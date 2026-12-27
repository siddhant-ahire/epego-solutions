const service = (title, icon, image, description, items) => ({
  title,
  icon,
  image: "/p" + image + ".webp",
  description,
  items,
});
export default {
  tagline: "Your complete corporate solutions partner",
  headline: "One Partner.",
  accent: "Multiple Solutions.",
  intro:
    "From interiors and construction to facilities, events and business support, we bring it all together through one point of contact.",
  image: "/lobby.webp",
  about:
    "Based in Mumbai, ZEPEGO Solutions helps businesses manage projects and everyday operations through one point of contact. We agree on scope and timelines with you, coordinate the right vendors and follow up through delivery.",
  phone: "+91 88989 57477",
  alternate: "+91 91520 69979",
  whatsapp: "+91 88989 57477",
  instagram: "",
  email: "zepegosolutions@gmail.com",
  location: "Mumbai, Maharashtra, India",
  industries:
    "Corporate offices, Retail & showrooms, Gyms & fitness centres, Cafés & restaurants, Industrial & warehouses, Commercial spaces, Homes & apartments, Events & exhibitions",
  services: [
    service(
      "Interiors & Fit-Outs",
      "building-2",
      1,
      "Turn an empty space into a working office, shop, gym or home. We coordinate design, finishes and installation.",
      "Turnkey interiors and renovations|Wall panels, painting and moulding|Wood, vinyl, carpet and gym flooring|False ceilings and lighting|Glass and aluminium partitions",
    ),
    service(
      "Civil & Construction",
      "hard-hat",
      2,
      "Plan structural changes and coordinate contractors from initial site work through finishing.",
      "RCC and masonry work|Plastering, tiling and brickwork|Waterproofing and terrace treatment|Demolition and refurbishment",
    ),
    service(
      "Furniture & Modular Solutions",
      "armchair",
      3,
      "Make better use of your space with furniture tailored to your layout and daily routines.",
      "Workstations and ergonomic seating|Meeting tables and reception desks|Custom carpentry and repairs|Modular kitchens, wardrobes and storage",
    ),
    service(
      "Facility Management",
      "spray-can",
      4,
      "Keep workplaces clean and functional with one-time or recurring support.",
      "Housekeeping and deep cleaning|Routine maintenance and repairs|Pantry staffing and supplies|Washroom hygiene",
    ),
    service(
      "Corporate Events & Catering",
      "calendar-days",
      25,
      "Coordinate your next meeting, launch or celebration from the venue to the menu.",
      "Conferences and launches|Floral décor and stage setup|Lighting, sound and event staffing|Catering and refreshments",
    ),
    service(
      "Travel & Transportation",
      "plane",
      8,
      "Bring travel plans and ground transport together for your team and guests.",
      "Hotels and itineraries|Airport transfers and employee transport|Luxury cars and outstation trips|Yacht bookings and private charters on request",
    ),
    service(
      "Corporate Gifting & Branding",
      "gift",
      26,
      "Source branded merchandise and thoughtful gifts for employees and clients.",
      "Welcome kits|Festive hampers|Custom merchandise|Bulk orders",
    ),
    service(
      "Procurement & Vendors",
      "package",
      16,
      "Coordinate suppliers, purchases and delivery for everyday business needs.",
      "Office supplies and equipment|Material sourcing|Supplier coordination|Logistics and delivery",
    ),
    service(
      "Property & Real Estate",
      "house",
      17,
      "Find a property that meets your business or residential needs.",
      "Office space sourcing|Commercial and residential enquiries|Rental and leasing support|Purchase and sale coordination",
    ),
  ],
};

export const headings = {
  home: { nav: "Home" },
  services: {
    nav: "Services",
    title: "Our Core Services",
    label: "What we do",
  },
  industries: {
    nav: "Industries",
    title: "Industries We Serve",
    label: "Who we serve",
  },
  gallery: {
    nav: "Gallery",
    title: "Work Gallery",
    label: "Selected projects",
  },
  clients: {
    nav: "Our Clients",
    title: "Our Clients",
    label: "Who we work with",
  },
  about: {
    nav: "About Us",
    title: "About ZEPEGO Solutions",
    label: "About us",
  },
  contact: {
    nav: "Contact",
    title: "Get in touch",
    label: "Contact us",
    form: "Request a quote",
  },
};
export const demoClients = [
  "Arcvale Studios",
  "Koru Vale",
  "Tessara Works",
  "Bloomfield Labs",
  "Orbit & Oak",
].map((name, n) => ({ name, logo: "/demo-" + (n + 1) + ".svg", demo: true }));
export const demoGallery = [
  {
    title: "Open-plan studio",
    category: "Office interiors",
    location: "Andheri, Mumbai",
    caption:
      "A workspace concept with daylight at the desks and a separate meeting room for focused conversations.",
    photos: ["/p1.webp", "/p3.webp"],
  },
  {
    title: "Commercial tower",
    category: "Civil construction",
    location: "Navi Mumbai",
    caption:
      "A commercial building concept showing the structural frame and a finished glass façade.",
    photos: ["/p2.webp", "/p17.webp"],
  },
  {
    title: "Corporate reception",
    category: "Turnkey fit-out",
    location: "Bandra, Mumbai",
    caption:
      "A reception concept pairing a timber feature wall with warm lighting and a marble counter.",
    photos: ["/lobby.webp"],
  },
].map((p) => ({ ...p, demo: true }));
export const flooring = {
  title: "Insomniacs office flooring",
  category: "Laminate flooring",
  location: "",
  caption:
    "ZEPEGO fitted 8 mm PANACHE water-resistant laminate flooring for the Insomniacs team. We cut and aligned the interlocking panels to fit the office layout, installed trim at the edges and transitions, then inspected and cleaned the finished floor.",
  photos: ["/flooring-2.webp", "/flooring-1.webp"],
};

export const brandDefaults = {
  showReel: true,
  reelLabel: "Watch our reel",
  logo: "/logo.webp",
  alt: "ZEPEGO Solutions",
  showLogo: true,
  copyright: "© {year} ZEPEGO Solutions",
  note: "",
  privacyLabel: "Privacy",
  privacyText:
    "We store enquiry details for follow-up. For 90 days we count visits and contact clicks with a random browser ID, browser and device type, referring site, approximate location when available and page load time. Enable Do Not Track to opt out. Contact us for removal of an enquiry.",
};
