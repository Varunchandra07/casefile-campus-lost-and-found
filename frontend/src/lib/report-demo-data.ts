export type ReportDemoPreset = {
  id: string;
  buttonLabel: string;
  title: string;
  category: string;
  zone: string;
  locationNote: string;
  minutesAgo: number;
  description: string;
  privateDetails: string;
  heldAtDesk: boolean;
};

export const REPORT_DEMO_PRESETS: ReportDemoPreset[] = [
  {
    id: "lost-bellroy-wallet",
    buttonLabel: "Lost Bellroy wallet",
    title: "Black Bellroy card wallet",
    category: "Bags & accessories",
    zone: "Student Centre",
    locationNote: "Student Centre café, near the north entrance",
    minutesAgo: 45,
    description:
      "Compact black leather card wallet with a worn corner and a small blue stitch.",
    privateDetails: "A blue transit card with a tiny star sticker inside.",
    heldAtDesk: false,
  },
  {
    id: "found-airpods-pro",
    buttonLabel: "Found AirPods Pro",
    title: "White AirPods Pro case",
    category: "Electronics",
    zone: "Main Library",
    locationNote: "Main Library, second-floor study tables",
    minutesAgo: 20,
    description:
      "White wireless earbud case with a clear cover and a small blue mark on the lid.",
    privateDetails: "A short silver keychain is attached to the case.",
    heldAtDesk: false,
  },
];
