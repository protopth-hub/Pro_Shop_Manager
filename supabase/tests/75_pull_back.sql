-- v12: the main branch takes goods back from a branch (pull_back_stock, the
-- other way round of transfer_stock), and a product photo shows on the sell screen.
:as_db
select stock_quantity as pb_main from branch_stock where branch_id = :main and product_id = :water \gset
select stock_quantity as pb_b2 from branch_stock where branch_id = :b2 and product_id = :water \gset
select cost_price as pb_main_cost from branch_stock where branch_id = :main and product_id = :water \gset
select coalesce(max(movement_id), 0) as pb_last from stock_movements \gset
:as_staff
select tests.eq(pull_back_stock(:b2, format('[{"product_id": %s, "quantity": 2}, {"product_id": %s, "quantity": 1}]', :water, :water)::jsonb, 'เก็บของกลับ'), 1,
  'main-branch staff pull goods back from a branch (same product twice counts once)');
:as_db
select tests.eq((select stock_quantity from branch_stock where branch_id = :b2 and product_id = :water), :pb_b2 - 3,
  'goods pulled back leave the branch');
select tests.eq((select stock_quantity from branch_stock where branch_id = :main and product_id = :water), :pb_main + 3,
  'goods pulled back arrive at the main branch');
select tests.eq((select cost_price from branch_stock where branch_id = :main and product_id = :water), :pb_main_cost::numeric,
  'the main branch keeps its own cost price');
select tests.eq((select string_agg(reason || ':' || change || ':' || note, ',' order by movement_id) from stock_movements
                 where movement_id > :pb_last), 'transfer_out:-3.000:ส่งคืนสาขาหลัก · เก็บของกลับ,transfer_in:3.000:รับคืนจาก สาขาตลาด · เก็บของกลับ',
  'both sides of the pull back are logged');
:as_owner
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 100000}]')$q$, :b2, :water),
  '%เหลือไม่พอ%', 'cannot pull back more than the branch holds');
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 1}]')$q$, :main, :water),
  '%ไม่ใช่สาขาหลัก%', 'cannot pull back from the main branch itself');
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 0}]')$q$, :b2, :water),
  '%', 'cannot pull back nothing');
select tests.throws(format($q$select pull_back_stock(%s, '[]')$q$, :b2), '%ไม่มีรายการ%', 'cannot pull back an empty list');
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 5}, {"product_id": %s, "quantity": -3}]')$q$, :b2, :water, :water),
  '%มากกว่า 0%', 'a minus line is refused, not netted away');
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 0.0004}]')$q$, :b2, :water),
  '%มากกว่า 0%', 'an amount that rounds to nothing is refused');
-- the same call twice (answer lost on a weak connection) moves goods once
:as_db
select stock_quantity as pb_main2 from branch_stock where branch_id = :main and product_id = :water \gset
:as_owner
select tests.eq(pull_back_stock(:b2, format('[{"product_id": %s, "quantity": 1}]', :water)::jsonb, null,
  'c0000000-0000-0000-0000-000000000002'), 1, 'a pull back with an id goes through');
select tests.eq(pull_back_stock(:b2, format('[{"product_id": %s, "quantity": 1}]', :water)::jsonb, null,
  'c0000000-0000-0000-0000-000000000002'), 1, 'the same pull back again answers the same');
:as_db
select tests.eq((select stock_quantity from branch_stock where branch_id = :main and product_id = :water), :pb_main2 + 1,
  'the same pull back again moves nothing twice');
-- goods whose stock is not counted cannot be pulled back
update products set track_stock = false where product_id = :coffee;
:as_owner
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 1}]')$q$, :b2, :coffee),
  '%ไม่ได้นับสต็อก%', 'cannot pull back a product whose stock is not counted');
:as_db
update products set track_stock = true where product_id = :coffee;
-- a branch that is switched off can still be emptied
:as_owner
select save_branch(jsonb_build_object('branch_id', :b2, 'is_active', false)) = :b2;
select tests.eq(pull_back_stock(:b2, format('[{"product_id": %s, "quantity": 1}]', :water)::jsonb), 1,
  'goods can be pulled back from a closed branch');
select save_branch(jsonb_build_object('branch_id', :b2, 'is_active', true)) = :b2;
-- who may not
:as_db
update staff set can_receive = false where user_id = '00000000-0000-0000-0000-00000000000b';
:as_staff
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 1}]')$q$, :b2, :water),
  '%บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้%', 'main-branch staff without goods-in cannot pull back');
:as_db
update staff set can_receive = true where user_id = '00000000-0000-0000-0000-00000000000b';
:as_nok
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 1}]')$q$, :b2, :water),
  '%บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้%', 'branch staff cannot pull goods back');
:as_other
select tests.throws(format($q$select pull_back_stock(%s, '[{"product_id": %s, "quantity": 1}]')$q$, :b2, :water),
  '%ไม่พบสาขา%', 'another shop cannot pull goods from our branch');
:as_anon
select tests.throws(format($q$select pull_back_stock(%s, '[]')$q$, :b2), '%', 'nobody signed out can pull goods back');
:as_db
select tests.eq((select count(*)::int from branch_stock p
                 where p.stock_quantity <> coalesce((select m.balance from stock_movements m
                                                     where m.product_id = p.product_id and m.branch_id = p.branch_id
                                                     order by m.movement_id desc limit 1), p.stock_quantity)), 0,
  'after pulling goods back, every branch''s stock matches its log');

-- A photo is there to be seen: setting one switches the sell-screen button to the photo,
-- removing it goes back to colour and shape.
select store_id as pb_store from products where product_id = :water \gset
select format('https://example.supabase.co/storage/v1/object/public/product-images/s%s/p%s/1700000000000.jpg', :pb_store, :water) as pb_url \gset
select tests.eq((select tile_mode from products where product_id = :water), 'color', 'a product starts with a colour button');
:as_owner
select set_product_image(:water, :'pb_url');
:as_db
select tests.eq((select tile_mode from products where product_id = :water), 'image', 'a photo set on a product shows on the sell screen');
:as_staff
select tests.eq((select tile_mode from list_products() where product_id = :water), 'image', 'staff are told to show the photo');
select tests.eq((select image_url from list_products() where product_id = :water), :'pb_url', 'staff get the photo address');
:as_owner
select set_product_image(:water, null);
:as_db
select tests.eq((select tile_mode || ':' || coalesce(image_url, 'none') from products where product_id = :water), 'color:none',
  'removing the photo goes back to colour and shape');
