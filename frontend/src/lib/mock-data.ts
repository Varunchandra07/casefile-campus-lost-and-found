import type { CaseFile } from "@/components/case-file-card";

export const CASE_FILES: CaseFile[] = [
  { id: "case-0042", number: "CASE-0042", title: "Wireless headphones", type: "Case", category: "Electronics", zone: "North Library", when: "Today, 9:42 AM", status: "Investigating", accent: "amber", icon: "🎧", lead: "A possible match was found nearby" },
  { id: "evidence-0017", number: "EVD-0017", title: "Canvas tote bag", type: "Evidence", category: "Bags & accessories", zone: "Student Centre", when: "Yesterday, 4:18 PM", status: "New evidence", accent: "blue", icon: "👜" },
  { id: "case-0038", number: "CASE-0038", title: "Silver water bottle", type: "Case", category: "Drinkware", zone: "Sports Complex", when: "Dec 8, 1:05 PM", status: "Case closed", accent: "mint", icon: "🥤" },
  { id: "evidence-0012", number: "EVD-0012", title: "Green knit scarf", type: "Evidence", category: "Clothing", zone: "East Gate", when: "Dec 7, 11:20 AM", status: "New evidence", accent: "mint", icon: "🧣" },
];
