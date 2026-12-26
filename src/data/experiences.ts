export interface ExperienceHighlight {
  title: string;
  description: string;
}

export interface Experience {
  title: string;
  company: string;
  companyUrl?: string;
  location: string;
  period: string;
  award?: string;
  highlights: ExperienceHighlight[];
}

export interface Publication {
  title: string;
  authors: string[];
  conference: string;
  date: string;
  articleNo: string;
  pages: string;
  link: string;
}

export const experiences: Experience[] = [
  {
    title: 'Solutions Architect',
    company: 'MTC FutureReady',
    companyUrl: 'https://mtcfr.org',
    location: 'Sydney, NSW',
    period: '2022.02 - Present',
    award: 'MTC Applause Award (2022)',
    highlights: [
      {
        title: 'Day to day',
        description: 'Most of my time goes into keeping the systems behind our current programs working. I build what teams ask for, and when something breaks I find the cause and fix it.'
      },
      {
        title: 'New programs',
        description: 'When MTC takes on a new government program, such as SEE, IEA, Workforce Australia, Self Employment Assistance, VET or EST, I work out how it will run in our CRM and then build it with the team. I work with the BI team on the data, and I make sure the system matches how the service is delivered and still works once staff are using it.'
      },
      {
        title: 'Tools for staff',
        description: 'I build and look after custom Salesforce screens (Lightning Web Components) that more than 500 staff use through the day to process enrolments, track participant progress and manage compliance. When a team needs something that no ready-made product does, I build it.'
      },
      {
        title: 'Data',
        description: 'Data from government departments doesn’t arrive in a form we can use. I build and maintain the integrations that bring it into our CRM, and the BI team reshapes it on the way in. Every new program needs this set up from scratch. I also connect other tools: Eventbrite and HubSpot for marketing, and AskNicely for the customer success team.'
      },
      {
        title: 'Reviews',
        description: 'I review what the team builds before it goes live. I check that it fits with the rest of the system, is easy to maintain and follows the patterns we’ve agreed on. The aim is to catch problems early.'
      },
      {
        title: 'Websites',
        description: 'I build and maintain WordPress sites, write custom plugins, and help the marketing team run campaigns and publish content.'
      }
    ]
  },
  {
    title: 'Research Placement Student',
    company: 'Walter and Eliza Hall Institute of Medical Research',
    companyUrl: 'https://www.wehi.edu.au',
    location: 'Melbourne, AU',
    period: '2021.07 - 2021.10',
    highlights: [
      {
        title: 'Finding out what was needed',
        description: 'I worked with the Blood Cells and Blood Cancer Division at WEHI and the Centre for Stem Cell Systems at the University of Melbourne. I started by finding out what the researchers needed to make their work easier.'
      },
      {
        title: 'Building',
        description: 'I extended the existing application and wrote documentation the researchers could follow on their own.'
      },
      {
        title: 'Working with researchers',
        description: 'I sat with the research teams, went through what was working and what wasn’t, then built improvements from what they told me.'
      },
      {
        title: 'Hosting',
        description: 'I published the updated application on the NECTAR Research Cloud so the whole research team could use it.'
      }
    ]
  },
  {
    title: 'Senior Technology Analyst',
    company: "Victoria's Secret & Co.",
    companyUrl: 'https://www.victoriassecretandco.com',
    location: 'Bangalore, IN',
    period: '2016.10 - 2020.02',
    award: 'Individual Achievement Award',
    highlights: [
      {
        title: 'Accelerator',
        description: 'I ran an internal accelerator that worked with more than 150 startups. I led 12 of them through building a prototype: checking the idea, agreeing what to build, and showing a working demo to the business.'
      },
      {
        title: 'New technology',
        description: 'I managed how new technology was brought into the company. The technology was the easy part. The hard part was getting everyone involved to work together so it kept being used after the pilot.'
      },
      {
        title: 'Innovation program',
        description: 'I set up and ran the internal innovation program: more than 200 people across 10 parts of the business, with a budget of USD 650,000. I set it up so an idea could get to a prototype without getting stuck in committees.'
      }
    ]
  },
  {
    title: 'Assistant System Engineer',
    company: 'Tata Consultancy Services',
    companyUrl: 'https://www.tcs.com',
    location: 'Chennai, IN',
    period: '2015.06 - 2016.10',
    award: 'Star of the Learners Group',
    highlights: [
      {
        title: 'Research',
        description: 'I followed new technology and startups in retail and worked out which were worth the team’s attention.'
      },
      {
        title: 'Prototypes',
        description: 'I turned the promising ones into working prototypes for retail clients, to show they could work before anyone spent serious money.'
      },
      {
        title: 'Running the lab',
        description: 'I maintained network code, managed enterprise sandboxes and kept the innovation lab running day to day.'
      }
    ]
  }
];

export const publications: Publication[] = [
  {
    title: 'Big Data Scalability, Methods and its Implications: A Survey of Current Practice',
    authors: [
      'J. Amudhavel',
      'D. Sathian',
      'R. S. Raghav',
      'Nirmala Rao Dhanawada',
      'P. Dhavachelvan',
      'K. Prem Kumar'
    ],
    conference: "ICARCSET '15: Proceedings of the 2015 International Conference on Advanced Research in Computer Science Engineering & Technology (ICARCSET 2015)",
    date: 'March 2015',
    articleNo: '56',
    pages: '1-5',
    link: 'https://dl.acm.org/doi/10.1145/2743065.2743121'
  }
];
