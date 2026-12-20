-- The vehicle's plate, on the listing.
--
-- Kamal, 19 December: «رقم لوحة ترقيم السيارة يتكتب فالحانة ديالو» - the plate
-- gets its own field on the rental contract, not appended to the vehicle name.
-- A Moroccan rental contract identifies the car by its plate, and nothing
-- collected it: the contract printed the listing title and the model line only.
--
-- Nullable on purpose: every existing row, the demo catalogue included, keeps
-- printing what it prints today until an agency fills the field in.
ALTER TABLE "listings" ADD COLUMN "plate_number" varchar(32);
