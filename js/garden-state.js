// Garden rules are independent of canvas drawing and browser storage.
export const ACHIEVEMENTS = Object.freeze([
  { id: "first", threshold: 1 },
  { id: "backend", zoneId: "backend-bed" },
  { id: "frontend", zoneId: "frontend-patch" },
  { id: "data", zoneId: "data-orchard" },
  { id: "greenhouse", zoneId: "greenhouse" },
  { id: "database", zoneId: "database-pond" },
  { id: "seedling", zoneId: "seedling-corner" },
  { id: "curious", threshold: 10 },
  { id: "master", all: true }
]);

export function isWalkableCell(map, signs, x, y) {
  const cell = map[y]?.[x] ?? "fence";
  return !cell.startsWith("plant:") && !cell.startsWith("object:") &&
    cell !== "water" && cell !== "fence" && !signs.has(`${x},${y}`);
}

export function findGardenPath(start, goal, canWalk) {
  const startKey = `${start.x},${start.y}`;
  const queue = [start];
  const previous = new Map([[startKey, null]]);
  let found = null;
  const offsets = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let index = 0; index < queue.length; index += 1) {
    const point = queue[index];
    if (goal(point.x, point.y)) { found = point; break; }
    for (const [dx, dy] of offsets) {
      const x = point.x + dx;
      const y = point.y + dy;
      const key = `${x},${y}`;
      if (previous.has(key) || !canWalk(x, y)) continue;
      previous.set(key, `${point.x},${point.y}`);
      queue.push({ x, y });
    }
  }
  if (!found) return null;
  const route = [];
  let key = `${found.x},${found.y}`;
  while (key !== startKey) {
    const [x, y] = key.split(",").map(Number);
    route.push({ x, y });
    key = previous.get(key);
    if (!key) return null;
  }
  return route.reverse();
}

export class GardenProgress {
  constructor(technologies) {
    this.technologies = technologies;
    this.ids = new Set(technologies.map((item) => item.id));
    this.discovered = new Set();
    this.unlocked = new Set();
  }

  count(zoneId) {
    if (!zoneId) return this.discovered.size;
    return this.technologies.filter((item) => item.zoneId === zoneId && this.discovered.has(item.id)).length;
  }

  total(zoneId) {
    return zoneId ? this.technologies.filter((item) => item.zoneId === zoneId).length : this.technologies.length;
  }

  discover(id) {
    if (!this.ids.has(id) || this.discovered.has(id)) return { newDiscovery: false, unlocked: [] };
    this.discovered.add(id);
    const unlocked = ACHIEVEMENTS.filter((achievement) => {
      if (this.unlocked.has(achievement.id)) return false;
      if (achievement.threshold) return this.count() >= achievement.threshold;
      if (achievement.all) return this.count() === this.total();
      return this.total(achievement.zoneId) > 0 && this.count(achievement.zoneId) === this.total(achievement.zoneId);
    }).map((achievement) => achievement.id);
    unlocked.forEach((achievement) => this.unlocked.add(achievement));
    return { newDiscovery: true, unlocked };
  }

  reset() {
    this.discovered.clear();
    this.unlocked.clear();
  }
}
