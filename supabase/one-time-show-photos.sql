-- Run ONCE, after the new schema.sql, in the Supabase SQL Editor.
-- Products that already have a photo but whose sell-screen button still shows
-- colour and shape (photos added from the website did that) switch to the photo.
-- From now on set_product_image does this by itself, so never run it again:
-- it would undo a button someone set to colour on purpose.
update products set tile_mode = 'image' where image_url is not null and tile_mode = 'color';
