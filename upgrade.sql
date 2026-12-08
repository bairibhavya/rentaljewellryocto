-- Apply once to the original Vaibhavi database. Existing bookings keep their IDs.
begin;
alter table public.jewellery add column parts text[] not null default '{}';
alter table public.rentals add column group_id uuid, add column item_name text,
 add column paid integer check(paid between 0 and rent), add column held integer check(held between 0 and deposit);
update public.rentals r set group_id=r.id,item_name=j.name from public.jewellery j where j.id=r.product_id;
alter table public.rentals alter column group_id set not null;
create index rental_group on public.rentals(group_id);
create function public.shop_clashes(item text,s date,e date,skip_group uuid default null)
returns setof public.rentals language sql stable set search_path=public as $$
 select r.* from rentals r join jewellery other on other.id=r.product_id join jewellery p on p.id=item
 where (array[p.id]||p.parts) && (array[other.id]||other.parts) and r.group_id is distinct from skip_group
 and (r.status='picked_up' or (r.status='confirmed' and r.start<=e and r."end">=s))
$$;
revoke all on function public.shop_clashes from public;
create function public.shop_catalogue(s date,e date) returns setof jsonb language sql stable security definer set search_path=public as $$
 select to_jsonb(p)||jsonb_build_object('availability',case when c.out then 'Rented out' when c.ranges is not null then 'Booked' else 'Available' end,'ranges',coalesce(c.ranges,'[]'::jsonb))
 from jewellery p left join lateral (select jsonb_agg(jsonb_build_array(start,"end") order by start) ranges,bool_or(status='picked_up') as out from shop_clashes(p.id,s,e)) c on true where p.active order by p.id
$$;
create function public.shop_order(ids text[],s date,e date,customer text,mobile text,walk boolean,ref uuid)
returns setof public.rentals language plpgsql security definer set search_path=public as $$
declare p jewellery%rowtype; used text[]:='{}'; prev text[]; item_code text; nowday date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 if walk and not public.is_owner() then raise exception 'Owner access required';end if;
 if ref is null or s is null or e is null or s<nowday or e<s or e-s>30 or coalesce(cardinality(ids),0) not between 1 and 100 or length(trim(coalesce(customer,''))) not between 2 and 80 or coalesce(mobile,'') !~ '^[0-9]{10,15}$' then raise exception 'Invalid enquiry';end if;
 perform pg_advisory_xact_lock(8435201);
 if exists(select 1 from rentals where group_id=ref) then
 select array_agg(product_id order by product_id) into prev from rentals where group_id=ref and name=customer and phone=mobile and start=s and "end"=e;
 if prev is distinct from array(select x from unnest(ids) x order by x) then raise exception 'Enquiry reference already used';end if;
 return query select * from rentals where group_id=ref; return;
 end if;
 if not walk and (select count(distinct group_id) from rentals where phone=mobile and created_at>now()-interval '15 min')>=5 then raise exception 'Please wait before sending another enquiry';end if;
 foreach item_code in array ids loop
 select * into strict p from jewellery where id=item_code and active for update;
 if (array[p.id]||p.parts)&&used or exists(select from shop_clashes(p.id,s,e)) then raise exception 'Item unavailable or shares another selected piece: %',p.name;end if;
 used:=used||array[p.id]||p.parts;
 insert into rentals(product_id,group_id,item_name,name,phone,start,"end",rent,deposit,status,paid,held) values(p.id,ref,p.name,customer,mobile,s,e,(e-s+1)*p.price,p.deposit,case when walk then 'confirmed' else 'pending' end,0,0);
 end loop;
 return query select * from rentals where group_id=ref order by product_id;
end$$;
create function public.shop_action(ref uuid,target text) returns void language plpgsql security definer set search_path=public as $$
declare r rentals%rowtype;begin
 if not is_owner() then raise exception 'Owner access required';end if;
 perform pg_advisory_xact_lock(8435201);
 for r in select * from rentals where group_id=ref order by product_id for update loop
 if target in ('confirmed','picked_up') and exists(select from shop_clashes(r.product_id,r.start,r."end",ref)) then raise exception 'Booking conflicts with another rental';end if;
 perform change_rental(r.id,target);
 end loop;
 if not found then raise exception 'Booking no longer exists';end if;
end$$;
create function public.shop_finances(line uuid,amount integer,security_amount integer) returns void language plpgsql security definer set search_path=public as $$
begin
 if not is_owner() or amount is null or security_amount is null then raise exception 'Invalid payment update';end if;
 perform pg_advisory_xact_lock(8435201);
 update rentals set paid=amount,held=security_amount where id=line;
 if not found then raise exception 'Booking no longer exists';end if;
end$$;
create function public.shop_cleanup(m text,ids uuid[]) returns void language plpgsql security definer set search_path=public as $$
declare n integer;begin
 if not is_owner() or m is null or m !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or m>=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM') then raise exception 'Choose a closed month';end if;
 perform pg_advisory_xact_lock(8435201);
 delete from rentals r where r.id=any(ids) and not exists(select from rentals x where x.group_id=r.group_id and
 (not(x.id=any(ids)) or to_char(x.start,'YYYY-MM')<>m or x.status not in ('cancelled','returned') or x.held is distinct from 0 or x.paid is distinct from (case when x.status='returned' then x.rent else 0 end)));
 get diagnostics n=row_count;
 if n is distinct from cardinality(ids) then raise exception 'Records changed. Export again';end if;
end$$;
revoke all on function public.request_rental,public.change_rental from anon,authenticated,public;
revoke all on function public.shop_order,public.shop_catalogue,public.shop_action,public.shop_finances,public.shop_cleanup from public;
grant execute on function public.shop_order,public.shop_catalogue to anon,authenticated;
grant execute on function public.shop_action,public.shop_finances,public.shop_cleanup to authenticated;
insert into public.jewellery(id,name,category,image,price,deposit,description) values
('VAI-006','Peacock Temple Haram','Temple','/images/VAI-006.webp','1400','2800','Includes one peacock temple haram.'),
('VAI-007','Kasulaperu Temple Haram','Temple','/images/VAI-007.webp','1450','2900','Includes one kasulaperu temple haram.'),
('VAI-008','Ruby Bridal Choker','Kundan & Polki','/images/VAI-008.webp','1100','2200','Includes one ruby bridal choker.'),
('VAI-009','Pearl Collar Choker','Kundan & Polki','/images/VAI-009.webp','1000','2000','Includes one pearl collar choker.'),
('VAI-010','Emerald Leaf Vaddanam','Vaddanam','/images/VAI-010.webp','1700','3400','Includes one emerald leaf vaddanam.'),
('VAI-011','Ruby Floral Vaddanam','Vaddanam','/images/VAI-011.webp','1750','3500','Includes one ruby floral vaddanam.'),
('VAI-012','Ruby Drop Jhumkas','Jhumkas','/images/VAI-012.webp','400','800','Includes one pair of earrings.'),
('VAI-013','Classic Bell Jhumkas','Jhumkas','/images/VAI-013.webp','450','900','Includes one pair of earrings.'),
('VAI-014','Pearl Bridal Set','Bridal sets','/images/VAI-014.webp','2100','4200','Includes one necklace and one matching pair of earrings.'),
('VAI-015','Emerald Bridal Set','Bridal sets','/images/VAI-015.webp','2000','4000','Includes one necklace and one matching pair of earrings.'),
('VAI-016','Lakshmi Coin Necklace','Short necklaces','/images/VAI-016.webp','750','1500','Includes one lakshmi coin necklace.'),
('VAI-017','Coral Short Necklace','Short necklaces','/images/VAI-017.webp','800','1600','Includes one coral short necklace.'),
('VAI-018','Pearl Short Necklace','Short necklaces','/images/VAI-018.webp','700','1400','Includes one pearl short necklace.'),
('VAI-019','Peacock Vanki','Vankis','/images/VAI-019.webp','550','1100','Includes one peacock vanki.'),
('VAI-020','Ruby Floral Vanki','Vankis','/images/VAI-020.webp','600','1200','Includes one ruby floral vanki.'),
('VAI-021','Emerald Leaf Vanki','Vankis','/images/VAI-021.webp','500','1000','Includes one emerald leaf vanki.'),
('VAI-022','Pearl Maang Tikka','Maang tikkas','/images/VAI-022.webp','350','700','Includes one pearl maang tikka.'),
('VAI-023','Ruby Maang Tikka','Maang tikkas','/images/VAI-023.webp','400','800','Includes one ruby maang tikka.'),
('VAI-024','Emerald Maang Tikka','Maang tikkas','/images/VAI-024.webp','300','600','Includes one emerald maang tikka.') on conflict(id) do nothing;
-- A set refers directly to physical pieces. Keep active reservations consistent if inventory is edited.
create function public.shop_validate_parts() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and new.parts=old.parts then return new;end if;
 perform pg_advisory_xact_lock(8435201);
 if new.id=any(new.parts) or exists(select from unnest(new.parts) code where not exists(select from jewellery p where p.id=code and cardinality(p.parts)=0)) or
 (cardinality(new.parts)>0 and exists(select from jewellery j where new.id=any(j.parts))) then raise exception 'Choose existing individual physical item codes';end if;
 if tg_op='UPDATE' and exists(select from rentals r where r.product_id=new.id and r.status in ('pending','confirmed','picked_up')) then raise exception 'Finish open bookings before changing set components';end if;
 return new;
end$$;
create trigger validate_parts before insert or update of parts on public.jewellery for each row execute function public.shop_validate_parts();

commit;
