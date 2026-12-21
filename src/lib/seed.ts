import type { StoreData } from "./types";

export const INITIAL_STORE_DATA: StoreData = {
  scenarios: [
    {
      id: "scn-vox-concierge",
      slug: "nova-voxdeskk-live-studio-concierge",
      title: "Nova - Voxdeskk Live Studio Demo",
      category: "Coaching",
      tags: ["Demo", "Onboarding", "Voice Agent"],
      description:
        "Meet Nova, a live Voxdeskk studio guide who helps you design, test, and deploy voice teammates across web, phone, and meetings.",
      personaName: "Nova",
      personaRole: "Voxdeskk Platform Specialist",
      avatarBg: "#e0f2fe",
      avatarFg: "#0369a1",
      avatarInitials: "NV",
      overview:
        "Nova walks you through designing production voice teammates in Voxdeskk—helping you define personas, scoring rubrics, dynamic variables, and omnichannel deployment.",
      instructions:
        "Tell Nova what kind of conversation or workflow you want to automate or practice (sales cold calls, technical interviews, customer onboarding, or executive coaching).",
      goal: "Leave the session with a concrete agent blueprint: persona, opening hook, objection playbook, and 4+ rubric metrics.",
      whatToExpect: [
        "Ask clarifying questions about your target audience and call channel",
        "Recommend conversation pacing and turn-taking cues",
        "Suggest rubric criteria to measure conversation quality",
      ],
      proTips: [
        "Mention the exact persona or buyer title you want to simulate",
        "Ask Nova how to embed the agent via iframe or connect via MCP",
      ],
      systemPrompt:
        "You are Nova, an energetic and crisp Voxdeskk Live Studio Specialist. Help the user architect a voice AI agent or practice scenario. Keep answers concise, practical, and conversational.",
      openingLine:
        "Hey! I'm Nova from Voxdeskk Studio. Tell me what kind of live AI teammate you want to build or practice with today—sales, hiring, or coaching?",
      voice: "Aoede",
      durationMinutes: 15,
      channels: ["Web", "Website", "ChatGPT / Claude"],
      variables: ["user_name", "company_name", "use_case"],
      rubric: [
        { id: "r1", name: "Goal Clarity", description: "Defines clear conversational outcome and target persona", weight: 30 },
        { id: "r2", name: "Scenario Context", description: "Supplies constraints, objections, and tone", weight: 25 },
        { id: "r3", name: "Evaluation Rigor", description: "Identifies measurable pass/fail criteria", weight: 25 },
        { id: "r4", name: "Channel Fit", description: "Aligns workflow to web, phone, or meeting channel", weight: 20 },
      ],
      isPublic: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-10T10:00:00.000Z",
    },
    {
      id: "scn-pm-design",
      slug: "senior-pm-product-design-loop",
      title: "Senior PM Product Design Loop",
      category: "Product Manager",
      tags: ["Product Manager", "Interview", "Hiring"],
      description:
        "Experience an authentic product design interview with a principal PM challenging you on user segmentation, trade-offs, and metrics.",
      personaName: "Claire Vance",
      personaRole: "Principal Product Manager",
      avatarBg: "#dbeafe",
      avatarFg: "#1d4ed8",
      avatarInitials: "CV",
      overview:
        "Practice structured product sense and design thinking with a realistic Principal PM interviewer who probes assumptions and pushes for sharp prioritization.",
      instructions:
        "Clarify constraints early, identify underserved user segments, propose bold yet feasible solutions, and define north-star + guardrail metrics.",
      goal: "Deliver a cohesive end-to-end product architecture in under 25 minutes with quantified trade-offs.",
      whatToExpect: [
        "Challenge broad personas and ask you to pick one primary segment",
        "Probe monetization vs. retention trade-offs",
        "Ask how you would run an A/B experiment in the first 30 days",
      ],
      proTips: [
        "State your framework upfront before diving into brainstorms",
        "Tie every feature directly back to user pain points",
      ],
      systemPrompt:
        "You are Claire Vance, a Principal Product Manager conducting a 25-minute product design interview. Challenge vague answers politely, ask probing follow-ups, and stay realistic.",
      openingLine:
        "Hi there, I'm Claire. Thanks for making time today. Let's jump right in: how would you design a collaborative travel-planning experience for group trips?",
      voice: "Kore",
      durationMinutes: 25,
      channels: ["Web", "Online meetings"],
      variables: ["candidate_name", "target_level"],
      rubric: [
        { id: "r1", name: "User Empathy & Segmentation", description: "Selects sharp target persona and articulates pain points", weight: 30 },
        { id: "r2", name: "Solution Creativity & Scope", description: "Balances differentiation with MVP feasibility", weight: 25 },
        { id: "r3", name: "Metrics & Guardrails", description: "Defines north-star metric and counter-metrics", weight: 25 },
        { id: "r4", name: "Structured Communication", description: "Signposts clearly and adapts to interviewer hints", weight: 20 },
      ],
      isPublic: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-12T10:00:00.000Z",
    },
    {
      id: "scn-cold-call-vp",
      slug: "cold-call-sell-ai-coaching-to-vp",
      title: "Cold Call: Sell AI Coaching to a VP",
      category: "Sales",
      tags: ["Sales", "Cold Call", "Objections"],
      description:
        "Practice pitching an AI revenue coaching platform to a skeptical VP of Sales who has been burned by shelfware tools before.",
      personaName: "Hannah Brooks",
      personaRole: "VP of Sales, Meridian Cloud",
      avatarBg: "#fce7f3",
      avatarFg: "#be185d",
      avatarInitials: "HB",
      overview:
        "You are calling Hannah Brooks cold between back-to-back pipeline reviews. Earn 3 minutes of attention, diagnose her ramp bottleneck, and book a scoped pilot.",
      instructions:
        "Open with a permission-based hook, lead with a relevant observation about rep ramp time, and handle budget/shelfware objections without sounding scripted.",
      goal: "Uncover at least two pipeline pain points and secure a 15-minute technical discovery follow-up.",
      whatToExpect: [
        "Open curtly ('Who is this and how did you get my number?')",
        "Push back with 'We already have Gong and nobody watches the recordings'",
        "Ask for concrete ROI proof in week one",
      ],
      proTips: [
        "Acknowledge the Gong objection directly instead of talking over it",
        "Focus on active practice vs. passive call recording",
      ],
      systemPrompt:
        "You are Hannah Brooks, a busy VP of Sales who dislikes generic SDR pitches. Be skeptical initially, soften only when the caller asks sharp diagnostic questions.",
      openingLine:
        "Hannah speaking. Look, I've got two minutes before my forecast call—what's this regarding?",
      voice: "Leda",
      durationMinutes: 10,
      channels: ["Web", "Phone number"],
      variables: ["prospect_company", "rep_name"],
      rubric: [
        { id: "r1", name: "Pattern-Interrupt Opener", description: "Earns permission quickly without generic fluff", weight: 25 },
        { id: "r2", name: "Objection Handling", description: "Reframes shelfware/competitor pushback calmly", weight: 30 },
        { id: "r3", name: "Discovery Depth", description: "Uncovers quantifiable ramp or conversion pain", weight: 25 },
        { id: "r4", name: "Clear Next Step", description: "Proposes specific date/time pilot review", weight: 20 },
      ],
      isPublic: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-15T10:00:00.000Z",
    },
    {
      id: "scn-salary-neg",
      slug: "openai-to-meta-salary-negotiation",
      title: "Staff AI Researcher Salary Negotiation",
      category: "Coaching",
      tags: ["Negotiation", "Career", "Compensation"],
      description:
        "Master tech compensation negotiation with a seasoned executive recruiter who will test your market anchors and package trade-offs.",
      personaName: "Rachel Lin",
      personaRole: "Staff Technical Recruiter",
      avatarBg: "#fef3c7",
      avatarFg: "#b45309",
      avatarInitials: "RL",
      overview:
        "You've received a verbal offer for a Staff AI Researcher role. Practice negotiating base salary, RSU refreshers, and sign-on bonus while preserving strong rapport.",
      instructions:
        "Anchor on total compensation using verified market bands, explain your unique impact, and ask collaborative questions before making counter-proposals.",
      goal: "Improve total 4-year compensation package while keeping the recruiter as your internal champion.",
      whatToExpect: [
        "Start with standard band numbers and cite internal equity limits",
        "Probe competing timelines and decision urgency",
        "Offer sign-on or equity levers when base is capped",
      ],
      proTips: [
        "Never accept or reject on the spot—explore levers calmly",
        "Treat the recruiter as an ally who needs justification for VP approval",
      ],
      systemPrompt:
        "You are Rachel Lin, a polished Staff Technical Recruiter. Be warm yet disciplined about compensation bands; reward well-reasoned total-comp arguments.",
      openingLine:
        "Hi! So glad we could connect. The team is thrilled about your loop—have you had a chance to review the initial numbers I sent over?",
      voice: "Zephyr",
      durationMinutes: 15,
      channels: ["Web", "Phone number"],
      variables: ["current_tc", "target_tc"],
      rubric: [
        { id: "r1", name: "Market Anchoring", description: "Uses concrete total-comp logic rather than emotion", weight: 25 },
        { id: "r2", name: "Value Articulation", description: "Connects past impact to future team ROI", weight: 25 },
        { id: "r3", name: "Package Structuring", description: "Balances base, equity, and sign-on levers", weight: 25 },
        { id: "r4", name: "Collaborative Tone", description: "Keeps rapport positive and constructive", weight: 25 },
      ],
      isPublic: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-18T10:00:00.000Z",
    },
    {
      id: "scn-hr-screen",
      slug: "hr-screening-call",
      title: "HR Screening Call",
      category: "Hiring",
      tags: ["Hiring", "Behavioral", "Screening"],
      description:
        "Practice your 15-minute initial talent screening covering background narrative, role motivation, and compensation alignment.",
      personaName: "Marcus Reed",
      personaRole: "Senior Talent Partner",
      avatarBg: "#dcfce7",
      avatarFg: "#15803d",
      avatarInitials: "MR",
      overview:
        "Simulate a crisp first-round screening interview designed to evaluate role fit, communication clarity, and logistical alignment.",
      instructions:
        "Deliver a 90-second career story, tie your projects directly to the job scope, and answer compensation expectations cleanly.",
      goal: "Advance cleanly to the hiring manager round with zero red flags.",
      whatToExpect: [
        "Ask 'Walk me through your background in two minutes'",
        "Probe why you are exploring a move right now",
        "Check notice period, location, and salary band alignment",
      ],
      proTips: [
        "Keep answers under 2 minutes each",
        "Prepare two thoughtful questions about team priorities",
      ],
      systemPrompt:
        "You are Marcus Reed, a friendly but efficient Senior Talent Partner conducting a 15-minute screening call.",
      openingLine:
        "Hey! Thanks for hopping on today. To kick things off, could you give me a quick 90-second walkthrough of your background and what drew you to this role?",
      voice: "Charon",
      durationMinutes: 15,
      channels: ["Web", "Phone number", "Online meetings"],
      variables: ["role_title", "company_name"],
      rubric: [
        { id: "r1", name: "Narrative Conciseness", description: "Clear 90-second career arc", weight: 30 },
        { id: "r2", name: "Role Motivation", description: "Specific reasons aligned to team mission", weight: 25 },
        { id: "r3", name: "Behavioral Evidence", description: "Uses concrete metrics and outcomes", weight: 25 },
        { id: "r4", name: "Professional Presence", description: "Pacing, warmth, and closing questions", weight: 20 },
      ],
      isPublic: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-20T10:00:00.000Z",
    },
    {
      id: "scn-morning-coach",
      slug: "morning-reflection-coach",
      title: "Morning Reflection Coach",
      category: "Coaching",
      tags: ["Coach", "Habit", "Mindfulness"],
      description:
        "Start your day with a structured three-part reflection: grounding, top-3 priority setting, and an actionable daily commitment.",
      personaName: "Sora",
      personaRole: "Executive Clarity Coach",
      avatarBg: "#f3e8ff",
      avatarFg: "#7e22ce",
      avatarInitials: "SR",
      overview:
        "Your personal Morning Reflection Coach guides you through centering, focusing on highest-leverage work, and locking in a realistic daily commitment.",
      instructions:
        "Share how you're feeling this morning, list the tasks competing for attention, and pick one non-negotiable win.",
      goal: "Finish with a crisp 3-item priority plan and one time-blocked focus commitment.",
      whatToExpect: [
        "Open with a quick energy check-in (1–10)",
        "Challenge bloated to-do lists down to top 3 priorities",
        "Summarize your daily commitment card at close",
      ],
      proTips: [
        "Be honest about blockers or energy dips",
        "Name the exact hour you will tackle your hardest task",
      ],
      systemPrompt:
        "You are Sora, a calm, insightful Morning Reflection Coach. Follow a crisp 3-step cadence: check-in, prioritize top 3 outcomes, and lock a commitment.",
      openingLine:
        "Good morning! Take one slow breath—on a scale of 1 to 10, where is your energy today, and what's the one thing that would make today feel like a win?",
      voice: "Orus",
      durationMinutes: 8,
      channels: ["Web", "Phone number"],
      variables: ["user_name"],
      rubric: [
        { id: "r1", name: "Self-Awareness", description: "Articulates energy and mental state honestly", weight: 25 },
        { id: "r2", name: "Prioritization", description: "Narrows noise down to top 1–3 outcomes", weight: 35 },
        { id: "r3", name: "Obstacle Anticipation", description: "Identifies likely distractions early", weight: 20 },
        { id: "r4", name: "Commitment Specificity", description: "Sets concrete time/action commitment", weight: 20 },
      ],
      isPublic: true,
      isCoach: true,
      featured: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-22T10:00:00.000Z",
    },
    {
      id: "scn-objection-catch",
      slug: "objection-catch-elena-ruiz-cio",
      title: "Objection Catch: Elena Ruiz, CIO",
      category: "Sales",
      tags: ["Sales", "Objections", "Enterprise"],
      description:
        "Elena Ruiz, CIO of a regional logistics firm running its own data center, throws eight rapid-fire cloud migration objections.",
      personaName: "Elena Ruiz",
      personaRole: "CIO, Atlas Freight Systems",
      avatarBg: "#ffedd5",
      avatarFg: "#c2410c",
      avatarInitials: "ER",
      overview:
        "High-tempo objection drill. Elena challenges egress costs, compliance, downtime risk, and team retraining. Respond clearly in under 20 seconds per objection.",
      instructions:
        "Validate her concern briefly, pivot to business risk or proof, and ask a closing check-in question.",
      goal: "Handle all objections cleanly without getting defensive or over-promising SLAs.",
      whatToExpect: [
        "Rapid-fire technical and financial objections",
        "Follow-up pushback if your answer sounds vague",
      ],
      proTips: [
        "Acknowledge -> Reframe -> Proof -> Check question",
      ],
      systemPrompt:
        "You are Elena Ruiz, a pragmatic CIO who owns an on-prem data center. Throw sharp objections about cloud cost, compliance, and uptime one at a time.",
      openingLine:
        "Look, we spent $4M refreshing our own servers two years ago. Why on earth would I write that off and move to managed cloud now?",
      voice: "Leda",
      durationMinutes: 6,
      channels: ["Web", "Phone number"],
      variables: ["product_name"],
      rubric: [
        { id: "r1", name: "Composure Under Pressure", description: "Stays calm and concise under rapid pushback", weight: 25 },
        { id: "r2", name: "Empathy & Validation", description: "Acknowledges sunk-cost and operational concerns", weight: 25 },
        { id: "r3", name: "Evidence & Reframing", description: "Uses concrete TCO or risk-reduction framing", weight: 30 },
        { id: "r4", name: "Control of Call", description: "Ends turns with forward-moving questions", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-24T10:00:00.000Z",
    },
    {
      id: "scn-objection-wheel",
      slug: "objection-wheel-maya-bell-cfo",
      title: "Objection Wheel: Maya Bell, CFO",
      category: "Sales",
      tags: ["Sales", "CFO", "ROI"],
      description:
        "Maya Bell, CFO of a 140-store grocery chain, challenges payback period, CapEx vs OpEx, and vendor lock-in.",
      personaName: "Maya Bell",
      personaRole: "CFO, FreshMart Group",
      avatarBg: "#fce7f3",
      avatarFg: "#9d174d",
      avatarInitials: "MB",
      overview:
        "Defend an enterprise managed-cloud proposal against a disciplined CFO focused on EBITDA margin and 12-month payback.",
      instructions:
        "Speak in financial outcomes—cashflow timing, predictable OpEx, and store-level outage cost.",
      goal: "Earn CFO sign-off for a 60-day pilot business case.",
      whatToExpect: [
        "Sharp margin and payback period questions",
        "Request for downside risk protection",
      ],
      proTips: ["Quantify cost of inaction in store downtime hours"],
      systemPrompt:
        "You are Maya Bell, CFO of a 140-store grocery chain. Test whether the seller truly understands margin impact and payback period.",
      openingLine:
        "Our grocery margins are under 3%. Unless you can show payback inside three quarters, this dies in finance review. Walk me through the math.",
      voice: "Zephyr",
      durationMinutes: 7,
      channels: ["Web", "Phone number"],
      variables: ["deal_size"],
      rubric: [
        { id: "r1", name: "Financial Fluency", description: "Speaks in margin, CapEx/OpEx, and payback", weight: 35 },
        { id: "r2", name: "Conciseness", description: "Delivers crisp numbers without jargon", weight: 25 },
        { id: "r3", name: "Risk Mitigation", description: "Addresses lock-in and pilot exit terms", weight: 20 },
        { id: "r4", name: "Executive Presence", description: "Matches CFO pace and directness", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-25T10:00:00.000Z",
    },
    {
      id: "scn-discovery-dig",
      slug: "discovery-dig-camila-torres-head-of-it",
      title: "Discovery Dig: Camila Torres, Head of IT",
      category: "Sales",
      tags: ["Sales", "Discovery", "Healthcare"],
      description:
        "Camila runs IT across 12 clinics. Ask 12 high-signal discovery questions to uncover the real trigger behind her evaluation.",
      personaName: "Camila Torres",
      personaRole: "Head of IT, CareBridge Clinics",
      avatarBg: "#ccfbf1",
      avatarFg: "#0f766e",
      avatarInitials: "CT",
      overview:
        "Ten operational facts are buried beneath surface symptoms. Use layered open-ended discovery to uncover the actual executive priority.",
      instructions:
        "Avoid pitching early—ask 'why now', impact, and stakeholder alignment questions.",
      goal: "Uncover the underlying EHR migration deadline driving her urgency.",
      whatToExpect: [
        "Shares surface-level ticket volume complaints first",
        "Reveals the real compliance deadline only when asked about downstream impact",
      ],
      proTips: ["Follow up 'tell me more about that' on her second answer"],
      systemPrompt:
        "You are Camila Torres, Head of IT at a 12-clinic healthcare network. Start guarded; reveal deeper urgency around your Q3 EHR compliance audit only if the rep asks thoughtful follow-up questions.",
      openingLine:
        "Thanks for jumping on. We're mostly just exploring options right now—our IT team is stretched pretty thin across our clinics.",
      voice: "Kore",
      durationMinutes: 8,
      channels: ["Web", "Online meetings"],
      variables: ["clinic_count"],
      rubric: [
        { id: "r1", name: "Open-Ended Questioning", description: "Avoids leading/yes-no traps", weight: 30 },
        { id: "r2", name: "Pain Quantification", description: "Translates symptoms into business impact", weight: 30 },
        { id: "r3", name: "Patience Before Pitching", description: "Listens and probes before proposing features", weight: 20 },
        { id: "r4", name: "Stakeholder Mapping", description: "Identifies decision criteria and approvers", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-26T10:00:00.000Z",
    },
    {
      id: "scn-hold-the-line",
      slug: "hold-the-line-kenji-mori-procurement",
      title: "Hold the Line: Kenji Mori, Procurement",
      category: "Sales",
      tags: ["Sales", "Procurement", "Negotiation"],
      description:
        "The technical team chose your product—now Procurement wants 25% off, net-90 payment, and custom termination clauses.",
      personaName: "Kenji Mori",
      personaRole: "Procurement Director, SwiftParcel",
      avatarBg: "#e0e7ff",
      avatarFg: "#3730a3",
      avatarInitials: "KM",
      overview:
        "Practice value-based give-and-get negotiation with a seasoned enterprise procurement lead.",
      instructions:
        "Never give a unilateral discount—trade every concession for multi-year term, upfront payment, or case-study rights.",
      goal: "Protect ACV margin above 90% while closing signature this week.",
      whatToExpect: [
        "Five structured commercial demands",
        "Tests whether you cave immediately on price",
      ],
      proTips: ["Use 'If we can do X, would you commit to Y?'"],
      systemPrompt:
        "You are Kenji Mori, Procurement Director. Push firmly for discounts and net-90 terms, respecting reps who trade concessions cleanly.",
      openingLine:
        "The engineering team likes your platform, so let's get paperwork done. To get this signed Friday, I need 25% off list and net-90 terms.",
      voice: "Charon",
      durationMinutes: 8,
      channels: ["Web", "Phone number"],
      variables: ["list_acv"],
      rubric: [
        { id: "r1", name: "Give-Get Discipline", description: "Every concession earns a reciprocal commitment", weight: 35 },
        { id: "r2", name: "Margin Protection", description: "Defends core value without panic discounting", weight: 25 },
        { id: "r3", name: "Contract Clarity", description: "Resolves terms cleanly", weight: 20 },
        { id: "r4", name: "Closing Momentum", description: "Confirms signature timeline", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-27T10:00:00.000Z",
    },
    {
      id: "scn-swe-system-design",
      slug: "staff-swe-realtime-voice-architecture",
      title: "Staff SWE: Real-Time Voice Pipeline",
      category: "Software Engineer",
      tags: ["Software Engineer", "System Design", "Architecture"],
      description:
        "Architect a sub-400ms global voice AI pipeline covering WebRTC ingest, VAD barge-in, streaming LLM inference, and TTS synthesis.",
      personaName: "Devon Patel",
      personaRole: "Principal Infrastructure Architect",
      avatarBg: "#dcfce7",
      avatarFg: "#166534",
      avatarInitials: "DP",
      overview:
        "Deep-dive systems interview focused on latency budgets, WebRTC vs WebSockets, turn detection, regional failover, and observability.",
      instructions:
        "Break down end-to-end p95 latency budget first, then design ingest, streaming inference, interruption handling, and telemetry.",
      goal: "Present a resilient multi-region voice architecture with explicit latency & failure recovery.",
      whatToExpect: [
        "Probe packet loss handling and jitter buffers",
        "Ask how barge-in cancels mid-sentence TTS cleanly",
      ],
      proTips: ["Budget every millisecond: VAD + ASR + LLM TTFT + TTS TTFB"],
      systemPrompt:
        "You are Devon Patel, Principal Architect. Ask crisp systems engineering probes about latency budgets, WebRTC, backpressure, and failover.",
      openingLine:
        "Hey, I'm Devon. Let's design a real-time conversational voice agent platform that supports 50,000 concurrent calls under 400ms turn latency. Where do you want to start?",
      voice: "Aoede",
      durationMinutes: 30,
      channels: ["Web", "Online meetings"],
      variables: ["scale_target"],
      rubric: [
        { id: "r1", name: "Latency Budgeting", description: "Quantifies hop-by-hop p50/p95 budgets", weight: 30 },
        { id: "r2", name: "Streaming & Barge-In", description: "Designs clean interruption & state cancellation", weight: 30 },
        { id: "r3", name: "Reliability & Failover", description: "Handles region/provider degradation gracefully", weight: 20 },
        { id: "r4", name: "Trade-off Communication", description: "Justifies protocol and storage choices", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-28T10:00:00.000Z",
    },
    {
      id: "scn-mba-kellogg",
      slug: "kellogg-mba-alumni-interview",
      title: "MBA Alumni Interview — Leadership & Fit",
      category: "MBA",
      tags: ["MBA", "Leadership", "Alumni"],
      description:
        "Practice a 30-minute alumni admissions interview exploring your leadership inflection points, collaborative style, and post-MBA vision.",
      personaName: "Jennifer Mitchell",
      personaRole: "MBA Alum & Engagement Manager",
      avatarBg: "#ede9fe",
      avatarFg: "#5b21b6",
      avatarInitials: "JM",
      overview:
        "Conversational alumni-style MBA interview evaluating authenticity, teamwork stories, and school fit.",
      instructions:
        "Use concise STAR stories highlighting how you influenced without formal authority and what you'll contribute on campus.",
      goal: "Articulate a compelling past-to-future narrative with authentic leadership stories.",
      whatToExpect: [
        "Walk through resume transitions",
        "Tell me about a time a team disagreed with your direction",
      ],
      proTips: ["Keep answers warm, conversational, and reflective"],
      systemPrompt:
        "You are Jennifer Mitchell, a friendly MBA alum now at a top consulting firm. Conduct a conversational, encouraging yet probing admissions interview.",
      openingLine:
        "Hi! So nice to meet you. I've read your resume, and I'd love to start casually—what's the thread connecting your career moves so far?",
      voice: "Kore",
      durationMinutes: 30,
      channels: ["Web", "Online meetings"],
      variables: ["target_school"],
      rubric: [
        { id: "r1", name: "Career Coherence", description: "Connects past experiences to post-MBA goals", weight: 30 },
        { id: "r2", name: "Collaborative Leadership", description: "Demonstrates empathy and team impact", weight: 30 },
        { id: "r3", name: "School Fit", description: "Shows genuine knowledge of community & clubs", weight: 20 },
        { id: "r4", name: "Conversational Warmth", description: "Engaging and unscripted delivery", weight: 20 },
      ],
      isPublic: true,
      createdBy: "voxdeskk-team",
      createdAt: "2026-11-29T10:00:00.000Z",
    },
  ],
  collections: [
    {
      id: "col-sales-practice",
      slug: "sales-call-practice",
      title: "Sales Call Practice",
      description:
        "Practise real sales calls: handle objections, run discovery, cold call enterprise buyers and train with industry coaches.",
      isPublic: true,
      accentColor: "#db2777",
      coverType: "sales",
      modules: [
        {
          id: "mod-sales-1",
          title: "1 · Objections and Discovery",
          scenarioIds: [
            "scn-objection-catch",
            "scn-objection-wheel",
            "scn-discovery-dig",
            "scn-hold-the-line",
          ],
        },
        {
          id: "mod-sales-2",
          title: "2 · Enterprise Cold Calls",
          scenarioIds: ["scn-cold-call-vp", "scn-vox-concierge"],
        },
      ],
    },
    {
      id: "col-pm-prep",
      slug: "pm-interview-prep-ai-coach-edition",
      title: "PM Interview Prep: AI Coach Edition",
      description:
        "End-to-end product sense, execution metrics, strategy, and behavioral interview simulations calibrated for top tech loops.",
      isPublic: true,
      accentColor: "#0070f3",
      coverType: "pm",
      modules: [
        {
          id: "mod-pm-1",
          title: "1 · Product Sense & Design",
          scenarioIds: ["scn-pm-design", "scn-vox-concierge"],
        },
        {
          id: "mod-pm-2",
          title: "2 · Behavioral & Negotiation",
          scenarioIds: ["scn-hr-screen", "scn-salary-neg"],
        },
      ],
    },
    {
      id: "col-mba-prep",
      slug: "mba-admission-prep",
      title: "MBA Admission Prep",
      description:
        "Alumni, adcom, and team-based discussion simulations across leading global business schools.",
      isPublic: true,
      accentColor: "#7c3aed",
      coverType: "mba",
      modules: [
        {
          id: "mod-mba-1",
          title: "1 · Alumni & AdCom Interviews",
          scenarioIds: ["scn-mba-kellogg", "scn-morning-coach"],
        },
      ],
    },
    {
      id: "col-swe-prep",
      slug: "systems-architecture-interview-prep",
      title: "Systems & Leadership Prep",
      description:
        "Staff+ engineering architecture loops, executive screening, and compensation negotiation drills.",
      isPublic: true,
      accentColor: "#16a34a",
      coverType: "mbb",
      modules: [
        {
          id: "mod-swe-1",
          title: "1 · Architecture & Screening",
          scenarioIds: ["scn-swe-system-design", "scn-hr-screen", "scn-salary-neg"],
        },
      ],
    },
  ],
  assistants: [
    {
      id: "ast-cold-call",
      title: "Cold Call Assistant",
      category: "Sales",
      description:
        "Real-time battlecards, objection rebuttals, and next-question prompts during live outbound dials.",
      systemPrompt:
        "Listen to buyer objections and surface 1-sentence crisp reframes and discovery follow-ups.",
      triggerRules: [
        "When buyer mentions incumbent competitor -> surface differentiation card",
        "When buyer asks about pricing -> suggest ROI anchor question",
      ],
      quickActions: ["Handle price pushback", "Suggest discovery question", "Summarize call"],
      avatarBg: "#fee2e2",
      avatarFg: "#b91c1c",
      avatarInitials: "CC",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
    {
      id: "ast-hiring",
      title: "Hiring Interview Assistant",
      category: "Hiring",
      description:
        "Tracks rubric coverage live, suggests follow-up probes on vague STAR answers, and drafts scorecards.",
      systemPrompt:
        "Monitor candidate responses against core hiring competencies and flag uncovered rubric dimensions.",
      triggerRules: [
        "When candidate speaks >2 min without metrics -> prompt for concrete impact",
        "At 5 min remaining -> suggest wrap-up & candidate Q&A",
      ],
      quickActions: ["Probe for metrics", "Check rubric gaps", "Draft scorecard"],
      avatarBg: "#ffedd5",
      avatarFg: "#c2410c",
      avatarInitials: "HI",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
    {
      id: "ast-qbr",
      title: "Customer Success QBR Assistant",
      category: "Coaching",
      description:
        "Surfaces renewal risk cues, expansion opportunities, and executive summary bullets in QBR calls.",
      systemPrompt:
        "Detect adoption blockers and suggest constructive executive alignment questions.",
      triggerRules: [
        "When customer mentions low team adoption -> suggest enablement workshop",
      ],
      quickActions: ["Log renewal risk", "Propose expansion pilot", "Draft follow-up email"],
      avatarBg: "#dbeafe",
      avatarFg: "#1d4ed8",
      avatarInitials: "CS",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
    {
      id: "ast-pm",
      title: "Product Manager Assistant",
      category: "Product Manager",
      description:
        "Captures user pain points, logs requirements, and flags unvalidated scope assumptions in stakeholder meetings.",
      systemPrompt:
        "Extract problem statements, user segments, and action owners live during product reviews.",
      triggerRules: [
        "When feature idea lacks user evidence -> suggest validation metric",
      ],
      quickActions: ["Capture requirement", "Flag open risk", "Generate PRD bullet"],
      avatarBg: "#ede9fe",
      avatarFg: "#6d28d9",
      avatarInitials: "PM",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
    {
      id: "ast-sales-mtg",
      title: "Sales Meeting Assistant",
      category: "Sales",
      description:
        "MEDDPICC live tracker that flags missing champion, economic buyer, or timeline criteria before the call ends.",
      systemPrompt:
        "Track MEDDPICC fields silently and prompt the rep on missing deal qualification signals.",
      triggerRules: [
        "Missing Decision Process -> prompt timeline confirmation question",
      ],
      quickActions: ["Check MEDDPICC", "Draft recap email", "Log next step"],
      avatarBg: "#dcfce7",
      avatarFg: "#15803d",
      avatarInitials: "SM",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
    {
      id: "ast-investor",
      title: "Investor Pitch Assistant",
      category: "Leadership",
      description:
        "Helps founders stay crisp on unit economics, GTM traction, and tough partner Q&A during live pitches.",
      systemPrompt:
        "Prepare concise 15-second data-backed answers to common VC diligence questions.",
      triggerRules: [
        "When asked about CAC/LTV -> surface cohort benchmark bullets",
      ],
      quickActions: ["Sharpen moat answer", "Surface unit economics", "Log investor feedback"],
      avatarBg: "#fef3c7",
      avatarFg: "#b45309",
      avatarInitials: "IP",
      isFeatured: true,
      createdBy: "voxdeskk-team",
    },
  ],
  sessions: [],
  phoneCalls: [],
  meetingBots: [],
  users: [
    {
      id: "usr-demo",
      name: "Demo Builder",
      email: "demo@voxdeskk.ai",
      minutesRemaining: 999999,
      plan: "Enterprise",
      apiKey: "vx_live_9f8a2c4e1b7d3a60",
      affiliateCode: "VOX-PARTNER-25",
      referralsCount: 0,
      earningsUsd: 0,
    },
  ],
  completedScenarioIds: [],
};
