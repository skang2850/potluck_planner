// The name a dish gets until its poll picks the real one: "Alex's Poll".
export function pollDishName(ownerName: string): string {
  return `${ownerName}'s Poll`.slice(0, 100); // the server's dish name limit
}

// Still waiting on its poll. "Undecided" is what older spots were saved as.
export function isUndecided(dishName: string, ownerName: string): boolean {
  return dishName === pollDishName(ownerName) || dishName === "Undecided";
}
