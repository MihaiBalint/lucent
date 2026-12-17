export function backdropShouldClose(down: unknown, up: unknown, backdrop: unknown) {
  return backdrop !== null && down === backdrop && up === backdrop;
}
