-- v12: stock_losses, the money that went out with goods taken out of stock
-- (spoiled, lost, own use, a stock count that came up short; a count that finds more is not put against it). Returns to the
-- supplier are not a loss.
:as_db
select cost_price as ls_cost from branch_stock where branch_id = :main and product_id = :water \gset
select (now() at time zone 'Asia/Bangkok')::date as ls_today \gset
-- make sure there is enough to take out, then note where the day stands
:as_owner
select adjust_stock(:water, 100, 'ตั้งต้นทดสอบ');
select coalesce(sum(loss) filter (where reason = 'waste'), 0) as ls_w0,
       coalesce(sum(loss) filter (where reason = 'lost'), 0) as ls_l0,
       coalesce(sum(loss) filter (where reason = 'use'), 0) as ls_u0,
       coalesce(sum(loss) filter (where reason = 'adjust'), 0) as ls_a0
from stock_losses(:'ls_today', :'ls_today') \gset
select remove_stock(:water, 2, 'waste', 'หมดอายุ');
select remove_stock(:water, 1, 'lost');
select remove_stock(:water, 1, 'use');
select remove_stock(:water, 1, 'return');
select adjust_stock(:water, 94, 'นับแล้วขาด 1');
select tests.eq((select coalesce(sum(loss) filter (where reason = 'waste'), 0) from stock_losses(:'ls_today', :'ls_today')) - :ls_w0,
                round(2 * :ls_cost::numeric, 2), 'spoiled goods are a loss at what they cost');
select tests.eq((select coalesce(sum(loss) filter (where reason = 'lost'), 0) from stock_losses(:'ls_today', :'ls_today')) - :ls_l0,
                round(1 * :ls_cost::numeric, 2), 'lost goods are a loss at what they cost');
select tests.eq((select coalesce(sum(loss) filter (where reason = 'use'), 0) from stock_losses(:'ls_today', :'ls_today')) - :ls_u0,
                round(1 * :ls_cost::numeric, 2), 'goods used by the shop are a loss at what they cost');
select tests.eq((select coalesce(sum(loss) filter (where reason = 'adjust'), 0) from stock_losses(:'ls_today', :'ls_today')) - :ls_a0,
                round(1 * :ls_cost::numeric, 2), 'a stock count that came up short is a loss at what the goods cost');
select tests.eq((select count(*)::int from stock_losses(:'ls_today', :'ls_today') where reason = 'return'), 0,
                'goods returned to the supplier are not a loss');
select tests.eq((select quantity from stock_losses(:'ls_today', :'ls_today') where reason = 'waste' and product_id = :water), 2.000::numeric,
                'the amount of goods taken out is listed with the money');
select tests.eq((select count(*)::int from stock_losses((:'ls_today'::date + 1), (:'ls_today'::date + 1))), 0, 'a day with nothing taken out has no losses');
-- a count that finds more is not put against the loss
select adjust_stock(:water, 99, 'นับแล้วเกิน 5');
select tests.eq((select coalesce(sum(loss) filter (where reason = 'adjust'), 0) from stock_losses(:'ls_today', :'ls_today')) - :ls_a0,
                round(1 * :ls_cost::numeric, 2), 'a count that finds more than was thought does not come off the loss');
-- who may see it
-- the same money per day, hour and month (for the net profit chart)
select tests.eq((select coalesce(sum(losses), 0) from loss_by_period(:'ls_today', :'ls_today')),
                (select coalesce(sum(loss), 0) from stock_losses(:'ls_today', :'ls_today')), 'losses per day add up to the losses of the day');
select tests.eq((select count(*)::int from loss_by_period(:'ls_today', :'ls_today')), 1, 'one day is one row');
select tests.eq((select coalesce(sum(losses), 0) from loss_by_period(:'ls_today', :'ls_today', 'hour')),
                (select coalesce(sum(loss), 0) from stock_losses(:'ls_today', :'ls_today')), 'losses per hour add up to the losses of the day');
select tests.ok((select bool_and(hour between 0 and 23) from loss_by_period(:'ls_today', :'ls_today', 'hour')), 'hours are 0 to 23');
select tests.eq((select coalesce(sum(losses), 0) from loss_by_period(date_trunc('month', :'ls_today'::date)::date, :'ls_today', 'month')),
                (select coalesce(sum(loss), 0) from stock_losses(date_trunc('month', :'ls_today'::date)::date, :'ls_today')), 'losses per month add up too');
select tests.eq((select count(*)::int from loss_by_period((:'ls_today'::date + 1), (:'ls_today'::date + 1))), 0, 'a day with nothing taken out has no row');
:as_other
select tests.eq((select count(*)::int from loss_by_period(:'ls_today', :'ls_today')), 0, 'another shop sees none of our losses per day');
select tests.eq((select count(*)::int from stock_losses(:'ls_today', :'ls_today')), 0, 'another shop sees none of our losses');
:as_nok
select tests.throws(format($q$select * from stock_losses('%s', '%s', 0)$q$, :'ls_today', :'ls_today'), '%ไม่มีสิทธิ์%', 'branch staff cannot add up every branch');
:as_nok
select tests.throws(format($q$select * from loss_by_period('%s', '%s', 'day', 0)$q$, :'ls_today', :'ls_today'), '%ไม่มีสิทธิ์%', 'branch staff cannot add up every branch per day');
:as_anon
select tests.throws(format($q$select * from stock_losses('%s', '%s')$q$, :'ls_today', :'ls_today'), '%', 'nobody signed out sees losses');
select tests.throws(format($q$select * from loss_by_period('%s', '%s')$q$, :'ls_today', :'ls_today'), '%', 'nobody signed out sees losses per day');
:as_db
