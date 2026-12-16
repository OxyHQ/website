export const INITIATIVE_SEO = {
  title: 'The Oxy Initiative',
  description:
    'Explore Oxy’s community work in education, agriculture, clean water and the environment, and find ways to take part.',
  canonicalPath: '/initiative',
};

// These are examples of the four areas of work, not a list of funded projects.
export const initiativeAreas = [
  {
    id: 'community',
    name: 'Community',
    color: 'var(--chart-2)',
    title: 'A place to learn together',
    focus:
      'Local groups know where people need help, from education and health to recovery after a disaster.',
    idea: 'A library could host a weekly drop-in session where neighbours help each other use online public services.',
  },
  {
    id: 'agriculture',
    name: 'Agriculture',
    color: 'var(--success)',
    title: 'A harvest that travels less',
    focus:
      'Sustainable agriculture starts with healthy soil and a dependable way for growers to reach people nearby.',
    idea: 'A group of small farms could publish a shared harvest calendar so local kitchens can plan meals around what’s in season.',
  },
  {
    id: 'water',
    name: 'Water',
    color: 'var(--chart-5)',
    title: 'A shorter walk for water',
    focus:
      'Reliable access to clean water depends on people knowing where to find it and who maintains each water point.',
    idea: 'Residents could map public fountains, note which ones are out of service and share the list with local maintenance teams.',
  },
  {
    id: 'environment',
    name: 'Environment',
    color: 'var(--chart-1)',
    title: 'A cleaner shoreline',
    focus: 'People who live near the coast can spot changes that a single visit misses.',
    idea: 'A beach cleanup group could record the waste it collects each month and use the results to work with nearby businesses on reducing packaging.',
  },
] as const;

export type InitiativeArea = (typeof initiativeAreas)[number];

export const participation = [
  {
    title: 'Bring a project',
    body: 'Tell us who you work with, the problem you’re trying to solve and where Oxy could help.',
    href: '/partners/#become-a-partner',
  },
  {
    title: 'Suggest a product change',
    body: 'Use the feature board to describe what your community needs from an Oxy app.',
    href: '/features/',
  },
  {
    title: 'Volunteer your skills',
    body: 'Read an issue, improve a guide or offer a fix in one of Oxy’s public repositories.',
    href: 'https://github.com/OxyHQ',
  },
  {
    title: 'Support Oxy',
    body: 'See the ways you can help maintain the software and infrastructure behind Oxy.',
    href: '/sustain/',
  },
];
