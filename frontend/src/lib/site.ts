export const siteConfig = {
  name: "Lewura",
  tagline: "Arrive well. Stay beautifully.",
  description:
    "Book verified short-let stays and trusted travel services across Lagos.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  email: "hello@lewura.com",
} as const;

export const cities = ["Lekki", "Victoria Island", "Ikeja"] as const;
