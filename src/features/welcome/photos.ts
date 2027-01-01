import address from "../../../assets/welcome/address.jpg";
import contact from "../../../assets/welcome/contact.jpg";
import name from "../../../assets/welcome/name.jpg";
import numbers from "../../../assets/welcome/numbers.jpg";

/**
 * One for each step, made with AI: these people do not exist. `aspect` is the width of its shape
 * for each unit of height, and another one in each step. The last one is the lowest, because its
 * step asks the most.
 */
export const PHOTOS = [
  { name: "name", source: name, aspect: 1.35 },
  { name: "address", source: address, aspect: 0.62 },
  { name: "numbers", source: numbers, aspect: 1 },
  { name: "contact", source: contact, aspect: 1.9 },
] as const;
