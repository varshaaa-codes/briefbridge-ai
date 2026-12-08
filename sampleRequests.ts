import type {
  BriefAnalysisResult,
  SampleRequestScenario,
} from "../types/brief.ts";

export const SAMPLE_SCENARIOS: SampleRequestScenario[] = [
  {
    id: "retail-portal",
    label: "B2B Wholesale Redesign",
    context: "Slack message from operations director",
    requestText: `Hey team, we need to redo our website before our Q3 trade show. Right now wholesalers can't easily reorder bulk items without emailing our sales rep, and our catalog looks dated on phones. We want a modern portal where approved buyers can log in, see their custom pricing, and place repeat orders fast. We already use Shopify for retail and NetSuite for inventory, so it needs to play nicely with those somehow. Not sure yet about exact budget or whether we need a whole new brand look, let's figure that out on a call.`,
  },
  {
    id: "clinic-intake",
    label: "Patient Intake App",
    context: "Forwarded email from clinic founder",
    requestText: `Hi! Looking to build a mobile-friendly web app for our three physical therapy clinics. Patients currently fill out paper forms in the waiting room and our front desk types them in manually. We want patients to complete intake forms on their phone before arriving and have it sync into our scheduling system. Needs to look calm and trustworthy, and obviously handle patient data securely. Hoping to launch sometime in the fall, maybe starting with one clinic first.`,
  },
  {
    id: "analytics-hub",
    label: "Executive Reporting Dashboard",
    context: "Discovery note from SaaS VP of Finance",
    requestText: `We need an internal dashboard for leadership to track weekly revenue, churn, and support ticket volume in one place instead of pulling five CSVs every Monday morning. Ideally role-based so department leads only see their own team metrics while executives see everything. Needs clean export to PDF for board meetings. No preference on tech stack as long as IT can maintain it.`,
  },
];

export const DEMO_ANALYSES_BY_SCENARIO_ID: Record<string, BriefAnalysisResult> = {
  "retail-portal": {
    confirmedRequirements: [
      {
        requirement:
          "Launch a redesigned website ahead of the client's Q3 trade show.",
        sourceQuote: "redo our website before our Q3 trade show",
      },
      {
        requirement:
          "Provide an authenticated portal exclusively for approved wholesale buyers.",
        sourceQuote: "portal where approved buyers can log in",
      },
      {
        requirement:
          "Display buyer-specific custom pricing and enable fast bulk repeat ordering.",
        sourceQuote: "see their custom pricing, and place repeat orders fast",
      },
      {
        requirement:
          "Ensure responsive mobile usability for browsing the wholesale catalog.",
        sourceQuote: "our catalog looks dated on phones",
      },
      {
        requirement:
          "Integrate with existing Shopify (retail) and NetSuite (inventory) systems.",
        sourceQuote:
          "use Shopify for retail and NetSuite for inventory, so it needs to play nicely with those",
      },
    ],
    missingDetails: [
      {
        area: "Exact Q3 Trade Show Date",
        detail:
          "Only 'Q3 trade show' is stated; no concrete launch deadline or UAT freeze date is given.",
        impact:
          "Prevents locking sprint milestones, QA buffers, and trade-show readiness.",
      },
      {
        area: "Budget & Commercial Boundaries",
        detail:
          "Client explicitly noted they are unsure about the exact budget.",
        impact:
          "Determines whether to configure Shopify B2B native features or build a custom portal.",
      },
      {
        area: "Visual Brand Scope",
        detail:
          "Unclear whether the project requires a full rebrand or strictly UI modernization.",
        impact:
          "Significantly alters design hours and stakeholder sign-off cycles.",
      },
      {
        area: "NetSuite & Shopify Data Flow",
        detail:
          "Unspecified which system is the source of truth for custom pricing, orders, and stock levels.",
        impact:
          "Affects integration architecture, middleware choice, and sync latency.",
      },
      {
        area: "Wholesale Payment & Approval Workflow",
        detail:
          "No mention of payment methods (Net-30 invoices, ACH, credit cards) or how buyers are approved.",
        impact:
          "Core checkout and onboarding flows cannot be scoped without payment and vetting rules.",
      },
    ],
    clientQuestions: [
      {
        question:
          "What is the exact date of the Q3 trade show, and do you need the portal live before the event for pre-show demos?",
        reason: "Establishes a hard launch target and working-backward schedule.",
        priority: "High",
      },
      {
        question:
          "Are you on Shopify Plus (which includes native B2B), or are we evaluating a custom portal integrated via APIs?",
        reason:
          "Drastically changes engineering effort, licensing cost, and timeline.",
        priority: "High",
      },
      {
        question:
          "Where is customer-specific wholesale pricing currently managed—inside NetSuite, spreadsheets, or Shopify?",
        reason:
          "Defines the system of record for pricing tiers and volume discounts.",
        priority: "High",
      },
      {
        question:
          "How should approved buyers pay at checkout (e.g., Net-30 purchase orders, credit card, ACH), and who approves new buyer accounts?",
        reason:
          "Clarifies checkout and account provisioning requirements.",
        priority: "High",
      },
      {
        question:
          "What is your target budget range, and should this project stay within your existing brand guidelines or include new visual branding?",
        reason:
          "Aligns creative scope and solution complexity with available investment.",
        priority: "Medium",
      },
    ],
    projectBrief: {
      projectTitle: "Wholesale Buyer Portal & Catalog Redesign",
      executiveSummary:
        "Redesign the client's web presence and introduce a mobile-friendly B2B wholesale portal before their Q3 trade show, allowing approved buyers to view custom pricing and submit bulk repeat orders without manual sales-rep emails.",
      confirmedScope:
        "• Authenticated portal for approved wholesale buyers\n• Custom buyer-specific pricing display\n• Streamlined bulk reorder workflow\n• Mobile-responsive wholesale catalog\n• Integration alignment with existing Shopify retail and NetSuite inventory systems",
      openUnknownsAndConstraints:
        "• [To be confirmed] Exact Q3 trade show date and target go-live milestone\n• [To be confirmed] Approved budget range\n• [To be confirmed] Full rebrand vs. UI refresh using existing brand assets\n• [To be confirmed] Shopify plan tier and NetSuite sync direction/frequency\n• [To be confirmed] Supported wholesale payment terms (Net-30, PO, card)",
      targetAudienceAndStakeholders:
        "Primary Users: Approved wholesale buyers placing bulk and repeat orders on desktop and mobile.\nInternal Stakeholders: Operations Director, wholesale sales representatives, and retail/inventory administrators.",
      recommendedNextSteps:
        "1. Schedule a 45-minute scoping call to confirm the Q3 trade show date and budget band.\n2. Audit current Shopify plan tier and NetSuite API/connector capabilities.\n3. Confirm whether visual rebranding is in scope or deferred to a later phase.",
    },
  },
  "clinic-intake": {
    confirmedRequirements: [
      {
        requirement:
          "Build a mobile-friendly web application for three physical therapy clinics.",
        sourceQuote:
          "mobile-friendly web app for our three physical therapy clinics",
      },
      {
        requirement:
          "Replace paper waiting-room forms so patients can complete intake on their phones prior to arrival.",
        sourceQuote:
          "complete intake forms on their phone before arriving",
      },
      {
        requirement:
          "Sync submitted intake data into the clinics' existing scheduling system to eliminate manual front-desk entry.",
        sourceQuote: "have it sync into our scheduling system",
      },
      {
        requirement:
          "Handle patient health data securely with a calm, trustworthy visual tone.",
        sourceQuote:
          "look calm and trustworthy, and obviously handle patient data securely",
      },
      {
        requirement:
          "Plan for a fall launch, potentially rolling out as a pilot at one clinic first.",
        sourceQuote:
          "launch sometime in the fall, maybe starting with one clinic first",
      },
    ],
    missingDetails: [
      {
        area: "Scheduling / EHR System Identity",
        detail:
          "The specific scheduling or practice management software is not named.",
        impact:
          "API availability or HL7/FHIR support dictates whether automated sync is feasible.",
      },
      {
        area: "Compliance & Regulatory Scope",
        detail:
          "Handling patient intake implies healthcare privacy rules (e.g., HIPAA / BAA requirements), which are not explicitly specified.",
        impact:
          "Requires compliant hosting, encryption, audit logging, and vendor Business Associate Agreements.",
      },
      {
        area: "Form Types & Clinical Workflows",
        detail:
          "Number of intake forms, insurance card photo uploads, e-signatures, and consent packets are unstated.",
        impact:
          "Determines form builder complexity, file storage, and validation logic.",
      },
      {
        area: "Patient Reminders & Delivery Channel",
        detail:
          "Unclear how patients receive the intake link (SMS, email, QR code at check-in).",
        impact:
          "Requires messaging provider setup and consent handling if automated SMS/email is expected.",
      },
    ],
    clientQuestions: [
      {
        question:
          "Which scheduling or EHR platform do your clinics currently use, and does it provide an open API or intake webhook?",
        reason: "Verifies technical feasibility for automated front-desk sync.",
        priority: "High",
      },
      {
        question:
          "Do your clinics require HIPAA compliance and signed Business Associate Agreements (BAAs) for all hosting and database vendors?",
        reason: "Non-negotiable architectural and legal requirement for patient PHI.",
        priority: "High",
      },
      {
        question:
          "How many distinct paper forms exist today, and do patients need to sign consent documents or upload insurance card/ID photos?",
        reason: "Defines document upload, e-signature, and conditional logic scope.",
        priority: "High",
      },
      {
        question:
          "How should patients receive their pre-visit link—via automated SMS/email reminders or manual links from the front desk?",
        reason: "Establishes notification triggers and scheduling integration depth.",
        priority: "Medium",
      },
      {
        question:
          "What exact date in the fall are you targeting for the single-clinic pilot, and what defines a successful rollout before expanding to all three clinics?",
        reason: "Sets pilot launch milestones and acceptance criteria.",
        priority: "Medium",
      },
    ],
    projectBrief: {
      projectTitle: "Digital Patient Intake Portal (Single-Clinic Pilot to 3-Clinic Rollout)",
      executiveSummary:
        "Develop a calm, mobile-first digital intake web application so physical therapy patients can complete pre-visit forms on their smartphones and automatically sync submissions into the clinic's scheduling system.",
      confirmedScope:
        "• Mobile-friendly patient intake web app\n• Pre-arrival digital completion replacing waiting-room paper forms\n• Automated sync into existing clinic scheduling system\n• Security-conscious patient data handling\n• Calm, trustworthy patient-facing interface\n• Phased rollout option starting with 1 clinic before expanding to all 3",
      openUnknownsAndConstraints:
        "• [To be confirmed] Name and API capabilities of current scheduling/EHR platform\n• [To be confirmed] Formal HIPAA / BAA compliance checklist and hosting requirements\n• [To be confirmed] Total number of intake/consent forms and photo upload needs\n• [To be confirmed] Link delivery mechanism (SMS, email, or waiting-room QR fallback)\n• [To be confirmed] Exact fall pilot target date and budget",
      targetAudienceAndStakeholders:
        "Primary Users: Outpatients completing pre-appointment intake on mobile phones.\nInternal Users: Front-desk coordinators and clinic administrators across 3 physical therapy locations.",
      recommendedNextSteps:
        "1. Identify the current scheduling/EHR software and review its integration API documentation.\n2. Collect samples of all existing paper intake and consent forms.\n3. Confirm HIPAA compliance boundaries and target fall pilot date.",
    },
  },
  "analytics-hub": {
    confirmedRequirements: [
      {
        requirement:
          "Build an internal leadership reporting dashboard consolidating weekly revenue, churn, and support ticket volume.",
        sourceQuote:
          "internal dashboard for leadership to track weekly revenue, churn, and support ticket volume in one place",
      },
      {
        requirement:
          "Eliminate manual Monday-morning aggregation across five separate CSV exports.",
        sourceQuote: "instead of pulling five CSVs every Monday morning",
      },
      {
        requirement:
          "Implement role-based access control distinguishing department leads from executives.",
        sourceQuote:
          "role-based so department leads only see their own team metrics while executives see everything",
      },
      {
        requirement:
          "Provide clean PDF export capability formatted for board meetings.",
        sourceQuote: "clean export to PDF for board meetings",
      },
      {
        requirement:
          "Select an architecture and tech stack that the internal IT team can maintain long-term.",
        sourceQuote: "No preference on tech stack as long as IT can maintain it",
      },
    ],
    missingDetails: [
      {
        area: "Upstream Data Sources",
        detail:
          "The five systems generating the current Monday CSVs (e.g., Stripe, Salesforce, Zendesk) are unnamed.",
        impact:
          "Determines whether automated API connectors, warehouse sync, or scheduled imports are needed.",
      },
      {
        area: "Metric Definitions & Calculation Logic",
        detail:
          "Formulas for 'weekly revenue' (bookings vs. MRR vs. cash) and 'churn' (logo vs. net dollar) are not defined.",
        impact:
          "Risk of mismatched executive numbers compared to Finance's existing spreadsheets.",
      },
      {
        area: "Authentication & IT Maintainability Criteria",
        detail:
          "No details on SSO provider (Okta, Google Workspace, Entra ID) or the internal IT team's core languages/cloud stack.",
        impact:
          "Directly governs tech stack choice and access provisioning.",
      },
      {
        area: "Historical Backfill & Refresh Cadence",
        detail:
          "Unclear whether data should refresh weekly, daily, or real-time, and how many quarters of historical data are needed.",
        impact:
          "Affects database schema, ETL scheduling, and chart trend views.",
      },
    ],
    clientQuestions: [
      {
        question:
          "Which five source tools produce the Monday morning CSVs today, and do they have APIs or an existing data warehouse?",
        reason: "Maps out automated data ingestion pipelines.",
        priority: "High",
      },
      {
        question:
          "What exact formulas does Finance use for weekly revenue and churn so dashboard KPIs match board reporting?",
        reason: "Prevents metric discrepancies across leadership teams.",
        priority: "High",
      },
      {
        question:
          "What programming languages, cloud infrastructure, and identity provider (SSO) does your internal IT team currently support?",
        reason: "Ensures the chosen stack meets the IT maintainability requirement.",
        priority: "High",
      },
      {
        question:
          "Which specific department roles exist, and what exact metric visibility boundaries apply to each department lead?",
        reason: "Defines the RBAC permission matrix before schema design.",
        priority: "Medium",
      },
      {
        question:
          "How far back should historical data be imported, and what specific layout or sections are required in the board-ready PDF export?",
        reason: "Scopes data backfill and PDF template formatting.",
        priority: "Medium",
      },
    ],
    projectBrief: {
      projectTitle: "Executive & Department Leadership Reporting Dashboard",
      executiveSummary:
        "Replace a manual five-CSV Monday reporting workflow with a centralized, role-based internal dashboard tracking weekly revenue, churn, and support ticket volume, complete with board-ready PDF exports and an IT-maintainable architecture.",
      confirmedScope:
        "• Centralized internal dashboard tracking weekly revenue, churn, and support ticket volume\n• Automated consolidation replacing five manual weekly CSV exports\n• Role-based access control (executive full view vs. scoped department lead views)\n• Board-meeting-ready PDF export functionality\n• Stack selected for long-term maintainability by internal IT",
      openUnknownsAndConstraints:
        "• [To be confirmed] Names and API access of the five source systems\n• [To be confirmed] Canonical Finance definitions for revenue and churn\n• [To be confirmed] Internal IT team's preferred stack, cloud host, and SSO provider\n• [To be confirmed] Full RBAC role matrix and historical data depth\n• [To be confirmed] Target delivery timeline and budget",
      targetAudienceAndStakeholders:
        "Primary Users: Executives (full cross-company visibility) and Department Leads (scoped team metrics).\nTechnical & Business Owners: VP of Finance (metric governance) and Internal IT Team (maintenance and access control).",
      recommendedNextSteps:
        "1. Collect the five sample CSVs and document the source platforms.\n2. Meet with Finance and IT to lock metric formulas, SSO requirements, and stack standards.\n3. Define the PDF board report layout before UI implementation.",
    },
  },
};
