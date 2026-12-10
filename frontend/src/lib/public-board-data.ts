export type PublicBoardItem = {
  id: string;
  number: string;
  kind: "lost" | "found";
  title: string;
  category: string;
  zone: string;
  createdAt: string;
  status: "open" | "matched" | "claimed" | "returned" | "closed";
  heldAtDesk: boolean;
};

export type PublicCampusStats = {
  total_cases: number;
  total_evidence: number;
  cases_closed: number;
  active_leads: number;
  avg_hours_to_return: number;
};

const sampleCreatedAt = (minutesAgo: number) =>
  new Date(Date.now() - minutesAgo * 60_000).toISOString();

export const SAMPLE_PUBLIC_ITEMS: PublicBoardItem[] = [
  {
    id: "sample-001",
    number: "EVD-0007",
    kind: "found",
    title: "Green folding rain umbrella",
    category: "accessories",
    zone: "Campus Shuttle & Main Gate Bay",
    createdAt: sampleCreatedAt(18),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-002",
    number: "CASE-0008",
    kind: "lost",
    title: "Black classic sunglasses",
    category: "accessories",
    zone: "Architecture & Design Studio",
    createdAt: sampleCreatedAt(31),
    status: "open",
    heldAtDesk: false,
  },
  {
    id: "sample-003",
    number: "CASE-0007",
    kind: "lost",
    title: "Silver laptop sleeve",
    category: "electronics",
    zone: "Convocation Auditorium",
    createdAt: sampleCreatedAt(52),
    status: "matched",
    heldAtDesk: false,
  },
  {
    id: "sample-004",
    number: "EVD-0006",
    kind: "found",
    title: "Red lanyard with brass keys",
    category: "keys",
    zone: "Robotics & Electronics Lab",
    createdAt: sampleCreatedAt(74),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-005",
    number: "CASE-0006",
    kind: "lost",
    title: "Keys on a red campus lanyard",
    category: "keys",
    zone: "Robotics & Electronics Lab",
    createdAt: sampleCreatedAt(96),
    status: "matched",
    heldAtDesk: false,
  },
  {
    id: "sample-006",
    number: "EVD-0005",
    kind: "found",
    title: "Silver USB-C power bank",
    category: "electronics",
    zone: "Computer Science Lecture Wing",
    createdAt: sampleCreatedAt(122),
    status: "open",
    heldAtDesk: false,
  },
  {
    id: "sample-007",
    number: "CASE-0005",
    kind: "lost",
    title: "Silver power bank charger",
    category: "electronics",
    zone: "Computer Science Lecture Wing",
    createdAt: sampleCreatedAt(143),
    status: "open",
    heldAtDesk: false,
  },
  {
    id: "sample-008",
    number: "EVD-0004",
    kind: "found",
    title: "Brown leather wallet",
    category: "wallets",
    zone: "North Quad Food Court",
    createdAt: sampleCreatedAt(170),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-009",
    number: "CASE-0004",
    kind: "lost",
    title: "Brown leather bifold wallet",
    category: "wallets",
    zone: "North Quad Food Court",
    createdAt: sampleCreatedAt(205),
    status: "matched",
    heldAtDesk: false,
  },
  {
    id: "sample-010",
    number: "EVD-0003",
    kind: "found",
    title: "Blue insulated water bottle",
    category: "drinkware",
    zone: "Indoor Sports Arena & Gym",
    createdAt: sampleCreatedAt(238),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-011",
    number: "CASE-0003",
    kind: "lost",
    title: "Blue Hydro Flask bottle",
    category: "drinkware",
    zone: "Indoor Sports Arena & Gym",
    createdAt: sampleCreatedAt(270),
    status: "open",
    heldAtDesk: false,
  },
  {
    id: "sample-012",
    number: "EVD-0002",
    kind: "found",
    title: "Student ID card holder",
    category: "student id",
    zone: "Student Union & Lost-and-Found Desk",
    createdAt: sampleCreatedAt(312),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-013",
    number: "CASE-0002",
    kind: "lost",
    title: "Campus ID card",
    category: "student id",
    zone: "Student Union & Lost-and-Found Desk",
    createdAt: sampleCreatedAt(346),
    status: "open",
    heldAtDesk: false,
  },
  {
    id: "sample-014",
    number: "EVD-0001",
    kind: "found",
    title: "Navy wireless earbuds case",
    category: "electronics",
    zone: "Central Library Reading Hall",
    createdAt: sampleCreatedAt(382),
    status: "open",
    heldAtDesk: true,
  },
  {
    id: "sample-015",
    number: "CASE-0001",
    kind: "lost",
    title: "Navy earbuds charging case",
    category: "electronics",
    zone: "Central Library Reading Hall",
    createdAt: sampleCreatedAt(426),
    status: "matched",
    heldAtDesk: false,
  },
];

export const SAMPLE_PUBLIC_STATS: PublicCampusStats = {
  total_cases: 8,
  total_evidence: 7,
  cases_closed: 0,
  active_leads: 6,
  avg_hours_to_return: 0,
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1"
).replace(/\/$/, "");

export async function fetchPublicBoard(): Promise<PublicBoardItem[]> {
  const response = await fetch(`${API_BASE}/public/items`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Public board unavailable");
  const records = (await response.json()) as Array<{
    id: string;
    kind: "lost" | "found";
    case_number: string;
    title: string;
    category: string;
    zone_id: string;
    status: PublicBoardItem["status"];
    created_at: string;
    held_at_desk: boolean;
  }>;
  return records.map((record) => ({
    id: record.id,
    number: record.case_number,
    kind: record.kind,
    title: record.title,
    category: record.category,
    zone: record.zone_id.replaceAll("-", " "),
    createdAt: record.created_at,
    status: record.status,
    heldAtDesk: record.held_at_desk,
  }));
}

export async function fetchCampusStats(): Promise<PublicCampusStats> {
  const response = await fetch(`${API_BASE}/public/stats`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Campus stats unavailable");
  return (await response.json()) as PublicCampusStats;
}
