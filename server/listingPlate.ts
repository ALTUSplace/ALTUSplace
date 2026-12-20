// The plate is the contract's identifier for a car.
//
// Kamal decided on 20 December that a car listing must carry one: the rental
// contract names the vehicle by plate, and a contract that cannot identify the
// car is not worth printing. Existing listings keep working — the refusal is at
// save time, so an agency is asked for the plate the next time it edits the car,
// not blocked out of its own inventory.
//
// The message carries all three languages because the server cannot know which
// one the form was in; the client shows its own sentence first and this is the
// backstop for a request made outside the form.

export const PLATE_REQUIRED_MESSAGE =
  "رقم لوحة الترقيم مطلوب للسيارة. / Le numéro de plaque est obligatoire pour une voiture. / A plate number is required for a car.";

export function requiresPlate(category: string | null | undefined): boolean {
  return (category ?? "").trim().toLowerCase() === "car";
}

export function plateIsMissing(category: string | null | undefined, plate: string | null | undefined): boolean {
  return requiresPlate(category) && (plate ?? "").trim().length === 0;
}
