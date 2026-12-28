export const initialEvents = [
  {
    id: "evt-1",
    title: "Global AI Summit 2024",
    category: "Technology",
    tagline: "Shaping the Future of Artificial Intelligence & Autonomous Systems",
    date: "2024-10-18",
    displayDate: "Oct 18 - 20, 2024",
    time: "09:00 AM - 05:00 PM PST",
    location: "San Francisco, CA",
    venue: "Moscone Center, 747 Howard St",
    isLive: true,
    isTrending: true,
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
    price: 299,
    isFree: false,
    attendeesCount: 2450,
    maxCapacity: 3000,
    organizer: {
      name: "TechSphere Foundation",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80",
      role: "Lead Tech Community"
    },
    speakers: [
      { name: "Dr. Elena Rostova", title: "Chief AI Scientist at NeuralLab", avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80" },
      { name: "Marcus Vance", title: "VP of Robotics, Future Mobility", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80" },
      { name: "Sophia Chen", title: "AI Ethics Lead & Author", avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "Join over 2,500 AI leaders, researchers, developers, and visionaries for three days of immersive keynote sessions, hands-on workshops, and networking opportunities. Experience live demonstrations of breakthrough LLMs, humanoid robotics, and edge computing.",
    agenda: [
      { time: "09:00 AM", title: "Opening Keynote: Next-Gen Autonomous Architectures" },
      { time: "11:30 AM", title: "Panel: AI Ethics & Governance in Enterprise" },
      { time: "02:00 PM", title: "Workshop: Building Scalable Agentic Systems" },
      { time: "04:30 PM", title: "Fireside Chat & Startup Pitch Competition" }
    ]
  },
  {
    id: "evt-2",
    title: "Neon Horizon Music & Arts Festival",
    category: "Music",
    tagline: "An Immersive 48-Hour Electronic & Visual Spectacle",
    date: "2024-11-05",
    displayDate: "Nov 05 - 07, 2024",
    time: "06:00 PM - 02:00 AM PST",
    location: "San Francisco, CA",
    venue: "Pier 70 Waterfront Arena",
    isLive: false,
    isTrending: true,
    image: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80",
    price: 145,
    isFree: false,
    attendeesCount: 4200,
    maxCapacity: 5000,
    organizer: {
      name: "Sonic Vibe Collective",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80",
      role: "Event Producer"
    },
    speakers: [
      { name: "K3Lvin (DJ)", title: "Headlining Producer", avatar: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=200&q=80" },
      { name: "Aria Nova", title: "Visual Light Sculptor", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "Experience the ultimate fusion of electronic soundscapes, 3D laser visual projections, and interactive art installations. Featuring world-renowned DJs, ambient domes, food truck alley, and neon glow lounges.",
    agenda: [
      { time: "06:00 PM", title: "Gates Open & Sunset Ambient Session" },
      { time: "08:30 PM", title: "Main Stage Light & Laser Symphony" },
      { time: "11:00 PM", title: "Headlining Set by K3Lvin" },
      { time: "01:00 AM", title: "Late Night Synthwave Afterparty" }
    ]
  },
  {
    id: "evt-3",
    title: "Venture Builder & Founder Summit",
    category: "Business",
    tagline: "Scale Your Startup from Seed to Series B and Beyond",
    date: "2024-10-24",
    displayDate: "Oct 24, 2024",
    time: "08:30 AM - 06:00 PM EST",
    location: "New York, NY",
    venue: "Spring Studios, Tribeca",
    isLive: false,
    isTrending: false,
    image: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80",
    price: 199,
    isFree: false,
    attendeesCount: 890,
    maxCapacity: 1000,
    organizer: {
      name: "Founder Network NYC",
      avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=120&q=80",
      role: "Venture Incubator"
    },
    speakers: [
      { name: "David Sterling", title: "Managing Partner, Beacon Ventures", avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80" },
      { name: "Rachel Adams", title: "Founder & CEO, FinFlow", avatar: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "An exclusive one-day summit connecting venture capitalists, angel investors, growth marketers, and ambitious founders. Includes speed networking rounds, pitch decks review, and growth masterclasses.",
    agenda: [
      { time: "08:30 AM", title: "Founder Breakfast & VIP Networking" },
      { time: "10:00 AM", title: "Masterclass: Raising Capital in 2025 Market" },
      { time: "01:30 PM", title: "1-on-1 VC Office Hours & Pitch Reviews" },
      { time: "04:30 PM", title: "Closing Keynote & Founder Mixer" }
    ]
  },
  {
    id: "evt-4",
    title: "Web Architecture & UX Design Expo",
    category: "Workshops",
    tagline: "Designing Next-Gen User Interfaces & Responsive Systems",
    date: "2024-11-12",
    displayDate: "Nov 12 - 13, 2024",
    time: "10:00 AM - 04:00 PM PST",
    location: "Online",
    venue: "Virtual Live Stream & Discord Lab",
    isLive: false,
    isTrending: true,
    image: "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80",
    price: 0,
    isFree: true,
    attendeesCount: 3100,
    maxCapacity: 5000,
    organizer: {
      name: "Design Guild Global",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80",
      role: "Design Community"
    },
    speakers: [
      { name: "Liam O'Connor", title: "Design System Architect", avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=200&q=80" },
      { name: "Maya Patel", title: "Head of Product Design", avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "A free online masterclass series exploring modern frontend design systems, micro-interactions, accessibility standards, and glassmorphism UI patterns.",
    agenda: [
      { time: "10:00 AM", title: "Building Material 3 & Modern Design Systems" },
      { time: "12:00 PM", title: "Figma to Code: Seamless Handoff Workflows" },
      { time: "02:30 PM", title: "Interactive Canvas & Motion Graphics in React" }
    ]
  },
  {
    id: "evt-5",
    title: "Artisan Culinary & Wine Tasting Gala",
    category: "Food & Drink",
    tagline: "A Celebration of Fine Gastronomy & Sommelier Pairings",
    date: "2024-11-20",
    displayDate: "Nov 20, 2024",
    time: "07:00 PM - 11:00 PM EST",
    location: "New York, NY",
    venue: "The Glasshouse NYC, 660 12th Ave",
    isLive: false,
    isTrending: false,
    image: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=80",
    price: 185,
    isFree: false,
    attendeesCount: 350,
    maxCapacity: 400,
    organizer: {
      name: "Epicurean Society",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&q=80",
      role: "Culinary Curator"
    },
    speakers: [
      { name: "Chef Jean-Luc Dubois", title: "3-Star Michelin Executive Chef", avatar: "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=200&q=80" },
      { name: "Isabella Rossi", title: "Master Sommelier", avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "Indulge in a 6-course tasting menu curated by Michelin-starred chefs, accompanied by rare vintage wine pairings. Includes live jazz music and dessert lounge.",
    agenda: [
      { time: "07:00 PM", title: "Champagne Reception & Canapés" },
      { time: "08:00 PM", title: "6-Course Gastronomic Dinner & Wine Tasting" },
      { time: "10:00 PM", title: "Live Jazz Quartet & Dessert Digestifs" }
    ]
  },
  {
    id: "evt-6",
    title: "Contemporary Digital Art & NFT Showcase",
    category: "Art & Culture",
    tagline: "Exploring Generative Art, 3D Sculptures & Digital Canvas",
    date: "2024-12-01",
    displayDate: "Dec 01 - 03, 2024",
    time: "11:00 AM - 08:00 PM PST",
    location: "San Francisco, CA",
    venue: "SF MoMA Modern Wing",
    isLive: false,
    isTrending: true,
    image: "https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1200&q=80",
    price: 45,
    isFree: false,
    attendeesCount: 1650,
    maxCapacity: 2000,
    organizer: {
      name: "Digital Horizon Gallery",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80",
      role: "Gallery Curator"
    },
    speakers: [
      { name: "Xavier Thorne", title: "Generative Artist & Programmer", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80" },
      { name: "Chloe Bennett", title: "AR Curator", avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80" }
    ],
    description: "Step into an immersive gallery featuring ultra-resolution LED canvases, augmented reality projections, and generative AI artwork created by top global digital artists.",
    agenda: [
      { time: "11:00 AM", title: "Gallery Opening & Interactive AR Walkthrough" },
      { time: "02:00 PM", title: "Artist Panel: The Evolution of Code as Art" },
      { time: "06:00 PM", title: "Night At The Museum: Ambient Music & Projection Mapping" }
    ]
  }
];
