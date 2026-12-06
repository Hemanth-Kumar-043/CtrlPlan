import type {
  AuditResult,
  GraphEdge,
  GraphNode,
  StepAlternative,
  WorkflowData,
} from "@/types/graph";
import { PROJECT_NAME } from "@/lib/constants";
import { layoutGraphNodes } from "@/lib/graph/layout";
import {
  applyRecoverySubgraph,
  calculateEstimatedDaysSaved,
  calculateReadinessScore,
  recomputeGraphStates,
} from "@/lib/graph/stateMachine";

export interface DemoPresetMeta {
  presetKey: "hospital-recovery" | "bengaluru-relocation";
  demoWorkflowId: string;
  badge: string;
  title: string;
  subtitle: string;
  prompt: string;
  estDaysSaved: number;
  nodeCount: number;
  highlightTags: string[];
}

export const DEMO_PRESET_CARDS: DemoPresetMeta[] = [
  {
    presetKey: "hospital-recovery",
    demoWorkflowId: "demo-hospital-recovery",
    badge: "Healthcare & Benefits",
    title: "Post-Hospital Discharge, Insurance Claim & State Health Benefit Recovery",
    subtitle:
      "Coordinate stamped discharge summaries, ICD-10 billing audits, TPA reimbursement, Karnataka AB-ArK co-benefits, and Section 80D recovery without claim rejection.",
    prompt:
      "My father was just discharged from a Bengaluru hospital after emergency surgery. We need to recover reimbursement through our private TPA insurance, claim Karnataka Ayushman Bharat Arogya Karnataka (AB-ArK) state health support, and reconcile employer medical benefits.",
    estDaysSaved: 19,
    nodeCount: 7,
    highlightTags: ["Discharge Seal", "Insurance Claim", "State Benefits", "Document Check"],
  },
  {
    presetKey: "bengaluru-relocation",
    demoWorkflowId: "demo-bengaluru-relocation",
    badge: "Relocation & Civic Setup",
    title: "Student-to-First-Job Relocation & Local Address/Scholarship Setup in Bengaluru",
    subtitle:
      "Sequence e-stamped rental agreements, employer HR address attestation, Aadhaar SSUP update, Seva Sindhu state portal sync, and Bengaluru bank/utility KYC.",
    prompt:
      "I just graduated and moved to Bengaluru for my first job. I need to set up local address proof, update my Aadhaar address, convert my student bank account to a salary KYC account, and register on Karnataka Seva Sindhu for state scholarship/civic benefits.",
    estDaysSaved: 14,
    nodeCount: 7,
    highlightTags: ["e-Stamp Lease", "Aadhaar SSUP", "Seva Sindhu", "Bank KYC"],
  },
];


/**
 * Easier / cheaper ways to finish each demo step. Amounts are deliberately approximate;
 * the UI tells users to verify fees on the official site.
 */
const DEMO_ALTERNATIVES: Record<string, StepAlternative> = {
  "hosp-discharge-pack": {
    title: "Ask for a digitally signed copy by email",
    details:
      "Most large hospitals can email a digitally signed discharge summary from the MRD or patient portal. Keep the stamped paper copy only for the final claim.",
    savings: "Saves a trip and photocopy charges",
    effort: "Often same day, no queue",
  },
  "hosp-itemized-bill": {
    title: "Download bills from the hospital portal or app",
    details:
      "Use the billing portal or app to download the itemised final bill and pharmacy invoices instead of waiting at the billing counter for duplicates.",
    savings: "Skips duplicate-copy charges some hospitals levy",
    effort: "No counter queue",
  },
  "hosp-icd-audit": {
    title: "Use the TPA's free pre-check, not a claims agent",
    details:
      "Ask the TPA helpdesk to confirm the diagnosis and procedure codes match your bill before you file. Paid claim agents usually take a share of the claim for the same check.",
    savings: "Saves agent fees (often a % of the claim)",
    effort: "One phone call",
  },
  "hosp-tpa-filing": {
    title: "File on the TPA / insurer app or portal",
    details:
      "Upload scans of the documents through the insurer's official app or portal and track the claim online, instead of couriering originals.",
    savings: "Saves courier cost and transit days",
    effort: "No courier or branch visit",
  },
  "hosp-abark-state": {
    title: "Use the hospital's Arogya Mitra desk",
    details:
      "Network hospitals have an Arogya Mitra help desk that handles the state-scheme paperwork. It is free; avoid anyone who charges to process it.",
    savings: "Free at the hospital desk",
    effort: "Handled alongside discharge",
  },
  "hosp-employer-buffer": {
    title: "Submit through the employer HR portal",
    details:
      "Upload the same scanned documents to your HR or benefits portal, or email HR one combined PDF, rather than submitting paper forms.",
    savings: "Saves printing and courier",
    effort: "One combined PDF",
  },
  "hosp-final-tax": {
    title: "Download statements online and keep them in DigiLocker",
    details:
      "Get the settlement letters and premium receipts from the insurer's portal and store them in DigiLocker so Section 80D proof is ready at filing time.",
    savings: "Free",
    effort: "No paper trail to keep",
  },
  "blr-rent-estamp": {
    title: "Buy the e-stamp on the official Karnataka portal",
    details:
      "Use the state's official e-stamping and registration services directly instead of a stamp vendor or agent who adds a markup.",
    savings: "Saves vendor or agent markup",
    effort: "Done from home",
  },
  "blr-hr-bonafide": {
    title: "Ask HR for a digitally signed letter",
    details:
      "A digitally signed bonafide or address letter sent by email is accepted by most banks and portals, with no printing or office stamp run.",
    savings: "Free",
    effort: "Usually same day",
  },
  "blr-doc-preflight": {
    title: "Run the free Document Auditor and use DigiLocker copies",
    details:
      "Check your documents with CtrlPlan's auditor, and pull verified copies from DigiLocker, instead of paying a print shop to review them.",
    savings: "Free",
    effort: "A few minutes",
  },
  "blr-aadhaar-ssup": {
    title: "Update your address online on myAadhaar",
    details:
      "Use the official UIDAI self-service portal with your rent agreement instead of visiting an enrolment centre. Check the current fee on uidai.gov.in.",
    savings: "Saves a centre visit (small or no fee, verify on uidai.gov.in)",
    effort: "No queue",
  },
  "blr-bank-kyc": {
    title: "Use the bank's Video KYC or net-banking update",
    details:
      "Most banks let you update address and convert to a salary account through Video KYC or net banking, with no branch visit.",
    savings: "Saves a branch trip",
    effort: "About 15 minutes online",
  },
  "blr-seva-sindhu": {
    title: "Apply yourself on the Seva Sindhu portal",
    details:
      "Register and apply directly on the official portal or app rather than through a cyber café or agent who charges per application.",
    savings: "Saves cyber café or agent fees",
    effort: "Track status online",
  },
  "blr-civic-ready": {
    title: "Keep everything in DigiLocker",
    details:
      "Store your agreement, Aadhaar, bank letter and certificates in DigiLocker so you can share verified copies instantly and carry no paper.",
    savings: "Free",
    effort: "No paper copies to carry",
  },
};

function withAlternatives(nodes: GraphNode[]): GraphNode[] {
  return nodes.map((n) => ({ ...n, alternative: DEMO_ALTERNATIVES[n.id] ?? n.alternative }));
}

function buildHospitalWorkflow(): WorkflowData {
  const rawNodes: GraphNode[] = [
    {
      id: "hosp-discharge-pack",
      label: "Collect Stamped Discharge Summary",
      description:
        "Obtain the original hospital discharge summary signed and stamped by the treating consultant and Medical Records Department (MRD), along with indoor case papers.",
      category: "Hospital MRD Desk",
      status: "ready",
      requiredDocs: [
        "Original Discharge Summary (Doctor Signed + Hospital Seal)",
        "Patient Aadhaar Card",
        "Hospital Admission Registration Slip",
      ],
      estDays: 1,
      draftedTemplate: `To,\nThe Medical Records Officer (MRD),\n[Hospital Name], Bengaluru\n\nSubject: Request for Stamped Original Discharge Summary & Attested Indoor Case Papers\n\nRespected Sir/Madam,\n\nI request the original duly signed and hospital-stamped Discharge Summary along with attested Indoor Case Papers (IPD No: [IPD_NUMBER]) for patient [PATIENT_NAME], admitted on [ADMISSION_DATE] and discharged on [DISCHARGE_DATE]. These documents are urgently required for TPA insurance reimbursement and state health benefit filing.\n\nRegards,\n[APPLICANT_NAME]\nPhone: [PHONE_NUMBER]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-itemized-bill",
      label: "Verify Itemized Final Bill & Pharmacy Receipts",
      description:
        "Collect consolidated final hospital bill with GSTIN, detailed breakup of consumables/implants, implant sticker invoices, and original pharmacy payment receipts.",
      category: "Hospital Billing",
      status: "ready",
      requiredDocs: [
        "Consolidated Final Bill with Receipt Numbers",
        "Detailed Itemized Breakup (Room, OT, Consumables)",
        "Original Pharmacy Bills & Diagnostic Reports",
      ],
      estDays: 1,
      draftedTemplate: `To,\nThe Chief Billing Supervisor,\n[Hospital Name], Bengaluru\n\nSubject: Request for Itemized Final Bill Breakup & Payment Receipts for Insurance Reimbursement\n\nDear Sir/Madam,\n\nPlease issue a complete itemized breakup of Final Bill No. [BILL_NUMBER] for patient [PATIENT_NAME] (IPD No: [IPD_NUMBER]), including implant batch stickers, diagnostic lab tariffs, and signed payment receipts with hospital GSTIN and seal.\n\nThank you,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-icd-audit",
      label: "Pre-Flight Cross-Document & ICD-10 Audit",
      description:
        "Run Vision pre-flight verification across Aadhaar, Policy E-Card, Discharge Summary, and Final Bill to catch spelling, DOB, or diagnosis-code mismatches before TPA submission.",
      category: "Pre-Flight Verification",
      status: "locked",
      requiredDocs: [
        "Patient Aadhaar Card (Front & Back)",
        "Stamped Discharge Summary",
        "Insurance Policy E-Card",
      ],
      estDays: 1,
      draftedTemplate: `INTERNAL PRE-FLIGHT CHECKLIST (${PROJECT_NAME})\n\n1. Verify exact spelling of Patient Name across Aadhaar, Insurance Policy, and Discharge Summary.\n2. Confirm Date of Birth / Age matches within 0 variance.\n3. Confirm Hospital Stamp, Doctor Registration No. (KMC), and ICD-10 diagnosis code are legible.\n4. Confirm cancelled cheque account holder matches policyholder name.`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-tpa-filing",
      label: "File TPA Reimbursement Claim (Part A & Part B)",
      description:
        "Submit Claim Form Part A (policyholder) and Part B (hospital-signed) with audited originals to the Insurance TPA within the mandatory 15-day post-discharge window.",
      category: "Insurance TPA",
      status: "locked",
      requiredDocs: [
        "Filled Insurance Claim Form Part A & Part B",
        "Audited Original Discharge Summary & Itemized Bills",
        "Cancelled Cheque (Policyholder Bank Account)",
      ],
      estDays: 7,
      draftedTemplate: `To,\nThe Claims Adjudication Desk,\n[TPA / Insurance Provider Name]\n\nSubject: Submission of Post-Hospitalization Reimbursement Claim — Policy No. [POLICY_NUMBER]\n\nDear Claims Team,\n\nPlease find enclosed Claim Form Part A & Part B along with original stamped discharge summary, itemized final bills totaling INR [CLAIM_AMOUNT], diagnostic reports, and cancelled cheque for NEFT settlement. All identity fields have been pre-verified for consistency.\n\nKindly acknowledge receipt with a Claim Intimation Number.\n\nSincerely,\n[POLICYHOLDER_NAME]\nPolicy No: [POLICY_NUMBER]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-abark-state",
      label: "Register Karnataka AB-ArK / State Co-Benefit",
      description:
        "Apply for Ayushman Bharat – Arogya Karnataka (AB-ArK) or Chief Minister Relief Fund supplementary assistance for uncovered tertiary care / non-payable consumables.",
      category: "Karnataka Health Dept",
      status: "locked",
      requiredDocs: [
        "AB-ArK / Ration Card & Patient Aadhaar",
        "Attested Copy of Discharge Summary",
        "Hospital Non-Payable Cost Estimate / Referral Note",
      ],
      estDays: 5,
      draftedTemplate: `To,\nThe District Arogya Mitra / Suvarna Arogya Suraksha Trust (SAST),\nBengaluru Urban, Karnataka\n\nSubject: Application for Post-Treatment State Health Assistance (AB-ArK / CMRF)\n\nRespected Officer,\n\nI am applying for state health benefit reimbursement/assistance under AB-ArK for tertiary medical treatment undergone by [PATIENT_NAME] (Aadhaar ending [LAST_4_DIGITS]). Enclosed are the attested discharge summary, hospital estimate, and ration/income verification.\n\nYours faithfully,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-employer-buffer",
      label: "Submit Secondary Employer / Corporate Buffer Claim",
      description:
        "Use the TPA Settlement Summary Letter to recover remaining co-pay or deductible balance through corporate group medical insurance.",
      category: "Employer HR / Benefits",
      status: "locked",
      requiredDocs: [
        "Primary TPA Settlement Summary Letter",
        "Attested Copies of Bills & Discharge Summary",
        "Employee ID & Corporate Mediclaim Card",
      ],
      estDays: 4,
      draftedTemplate: `To,\nHR Benefits & Group Insurance Desk,\n[Employer Name]\n\nSubject: Secondary Reimbursement Claim for Co-Pay Balance — Emp ID [EMP_ID]\n\nHi Team,\n\nMy primary insurer settled INR [PRIMARY_SETTLED] against total admissible medical expenses of INR [TOTAL_AMOUNT]. Please find attached the Primary TPA Settlement Summary and attested hospital documents to process the remaining balance of INR [BALANCE_AMOUNT] under our corporate group policy.\n\nBest regards,\n[EMPLOYEE_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "hosp-final-tax",
      label: "Reconcile Settlement & Generate Section 80D Pack",
      description:
        "Verify NEFT credit across primary TPA + state benefit + corporate buffer and archive non-reimbursed out-of-pocket medical receipts for Income Tax Section 80D/80DDB.",
      category: "Citizen Financial Closure",
      status: "locked",
      requiredDocs: [
        "Final TPA & State Benefit Settlement Letters",
        "Bank Credit Statement",
        "Unreimbursed Medical Receipts Summary",
      ],
      estDays: 1,
      draftedTemplate: `MEDICAL RECOVERY & TAX ARCHIVE SUMMARY (${PROJECT_NAME})\n\n- Total Hospital Billed: INR [TOTAL_AMOUNT]\n- Primary TPA Settled: INR [TPA_SETTLED]\n- Karnataka State Co-Benefit: INR [STATE_SETTLED]\n- Employer Buffer Settled: INR [CORP_SETTLED]\n- Net Out-of-Pocket Eligible for Section 80D/80DDB Deduction: INR [NET_OOP]`,
      position: { x: 0, y: 0 },
    },
  ];

  const rawEdges: GraphEdge[] = [
    {
      id: "e-h1-h3",
      source: "hosp-discharge-pack",
      target: "hosp-icd-audit",
      reason: "Discharge summary required for audit",
    },
    {
      id: "e-h2-h3",
      source: "hosp-itemized-bill",
      target: "hosp-icd-audit",
      reason: "Final bill required for cross-check",
    },
    {
      id: "e-h3-h4",
      source: "hosp-icd-audit",
      target: "hosp-tpa-filing",
      reason: "Verified docs unlock TPA filing",
    },
    {
      id: "e-h3-h5",
      source: "hosp-icd-audit",
      target: "hosp-abark-state",
      reason: "Attested pack unlocks AB-ArK filing",
    },
    {
      id: "e-h4-h6",
      source: "hosp-tpa-filing",
      target: "hosp-employer-buffer",
      reason: "Primary settlement letter needed",
    },
    {
      id: "e-h5-h7",
      source: "hosp-abark-state",
      target: "hosp-final-tax",
      reason: "State credit feeds final reconciliation",
    },
    {
      id: "e-h6-h7",
      source: "hosp-employer-buffer",
      target: "hosp-final-tax",
      reason: "Corporate settlement completes claim",
    },
  ];

  const evaluated = recomputeGraphStates(withAlternatives(rawNodes), rawEdges);
  const laidOut = layoutGraphNodes(evaluated, rawEdges, "LR");

  return {
    id: "demo-hospital-recovery",
    title: "Post-Hospital Discharge, TPA Insurance & Karnataka AB-ArK Recovery",
    scenarioPrompt: DEMO_PRESET_CARDS[0].prompt,
    presetKey: "hospital-recovery",
    estimatedDaysSaved: calculateEstimatedDaysSaved(laidOut, rawEdges),
    readinessScore: calculateReadinessScore(laidOut),
    nodes: laidOut,
    edges: rawEdges,
  };
}

function buildBengaluruWorkflow(): WorkflowData {
  const rawNodes: GraphNode[] = [
    {
      id: "blr-rent-estamp",
      label: "Execute Karnataka e-Stamped Rental Agreement",
      description:
        "Generate an 11-month residential lease on Karnataka SHCIL e-Stamp paper signed by both landlord and tenant with Bengaluru PIN code clearly stated.",
      category: "Housing & e-Stamp",
      status: "ready",
      requiredDocs: [
        "Tenant Aadhaar & PAN Card",
        "Landlord ID & Property Khata / Electricity RR No.",
        "Karnataka e-Stamp Paper (INR 100 / 200)",
      ],
      estDays: 1,
      draftedTemplate: `RESIDENTIAL RENTAL AGREEMENT REQUEST NOTE (${PROJECT_NAME})\n\nDear [LANDLORD_NAME],\n\nTo complete my Bengaluru local address verification for Aadhaar SSUP, Bank KYC, and Karnataka Seva Sindhu registration, please ensure our 11-month e-Stamped Rental Agreement includes:\n1. My full legal name matching Aadhaar: [FULL_NAME]\n2. Complete Bengaluru residential address with exact PIN code\n3. Landlord signature and BESCOM RR Number.\n\nThank you,\n[APPLICANT_NAME]`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-hr-bonafide",
      label: "Obtain Employer HR Joining & Address Letter",
      description:
        "Request an official letterhead joining confirmation and local address declaration from your Bengaluru employer HR desk (valid secondary KYC proof).",
      category: "Employer HR Desk",
      status: "ready",
      requiredDocs: [
        "Signed Offer / Joining Letter",
        "Employee ID Card",
        "Local PG / Flat Address Declaration",
      ],
      estDays: 2,
      draftedTemplate: `To,\nHuman Resources Department,\n[Company Name], Bengaluru\n\nSubject: Request for Employee Bonafide & Bengaluru Local Address Confirmation Letter\n\nHi HR Team,\n\nI have recently relocated to Bengaluru upon joining as [ROLE_TITLE] (Emp ID: [EMP_ID]). Could you please issue a signed bonafide letter on company letterhead confirming my employment and current Bengaluru residence address at [LOCAL_ADDRESS] for Bank Salary KYC and civic registration?\n\nRegards,\n[EMPLOYEE_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-doc-preflight",
      label: "Pre-Flight Address & Identity Consistency Audit",
      description:
        "Run Vision audit comparing Aadhaar, College/Employer Certificate, and Rental Agreement to detect spelling variations (e.g., initial vs expanded surname) or PIN mismatches.",
      category: "Pre-Flight Verification",
      status: "locked",
      requiredDocs: [
        "Existing Aadhaar Card",
        "Signed e-Stamp Rental Agreement or HR Letter",
        "Degree / College Transfer Certificate",
      ],
      estDays: 1,
      draftedTemplate: `PRE-FLIGHT IDENTITY CHECKLIST (${PROJECT_NAME})\n\n1. Confirm Applicant Name matches character-for-character between Aadhaar, Offer Letter, and Rental Agreement.\n2. Verify Bengaluru PIN Code and Ward/Locality format match India Post directory.\n3. Confirm e-Stamp certificate serial number and witness signatures are clearly visible.`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-aadhaar-ssup",
      label: "Submit UIDAI Aadhaar Address Update (SSUP)",
      description:
        "Upload the audited e-Stamp Rental Agreement on myAadhaar SSUP portal to update your Bengaluru local address and receive your URN tracking receipt.",
      category: "UIDAI / Central Govt",
      status: "locked",
      requiredDocs: [
        "Audited Registered/e-Stamped Rent Agreement",
        "Aadhaar-linked Mobile Number for OTP",
        "Online Fee Receipt (INR 50)",
      ],
      estDays: 5,
      draftedTemplate: `MYAADHAAR SSUP FILING SUMMARY (${PROJECT_NAME})\n\nPortal: https://myaadhaar.uidai.gov.in\nDocument Type Selected: Rent Agreement (Valid PoA)\nTarget Local Address: [BENGALURU_ADDRESS_WITH_PIN]\nAction: Retain URN PDF immediately after submission to unlock downstream Karnataka civic portals.`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-bank-kyc",
      label: "Convert Student Bank Account to Salary KYC",
      description:
        "Submit employer HR bonafide letter and Bengaluru local proof to upgrade your student savings account to a zero-balance corporate salary account with updated communication address.",
      category: "Banking & Finance",
      status: "locked",
      requiredDocs: [
        "Employer HR Bonafide & Offer Letter",
        "PAN Card & Aadhaar",
        "Local Address Proof / URN Receipt",
      ],
      estDays: 2,
      draftedTemplate: `To,\nThe Branch Manager,\n[Bank Name], [Bengaluru Branch]\n\nSubject: Request for Student-to-Salary Account Conversion & Local Address KYC Update\n\nDear Sir/Madam,\n\nI hold Savings Account No. [ACCOUNT_NUMBER] with your bank. Having relocated to Bengaluru for full-time employment with [COMPANY_NAME], I request conversion of my account to a Corporate Salary Account and updation of my communication address per the attached HR confirmation and local address proof.\n\nSincerely,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-seva-sindhu",
      label: "Register on Karnataka Seva Sindhu & Scholarship Portal",
      description:
        "Complete Karnataka Seva Sindhu / SSP (State Scholarship Portal) profile linking e-KYC Aadhaar and updated local bank DBT mapping for eligible state schemes.",
      category: "Karnataka Seva Sindhu",
      status: "locked",
      requiredDocs: [
        "Updated Aadhaar / e-KYC OTP",
        "Seeded Bank Account Passbook / IFSC",
        "University Graduation / Scholarship ID",
      ],
      estDays: 4,
      draftedTemplate: `To,\nThe Nodal Officer — Seva Sindhu / State Scholarship Portal (SSP),\nGovernment of Karnataka, Bengaluru\n\nSubject: Citizen Profile Activation & DBT Bank Seeding Verification\n\nRespected Sir/Madam,\n\nI have updated my Bengaluru residential KYC and seeded my bank account (IFSC: [IFSC_CODE]) with NPCI Aadhaar Mapper. Please approve my Seva Sindhu citizen profile and finalize pending post-matric / transition scholarship disbursement.\n\nRegards,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
      position: { x: 0, y: 0 },
    },
    {
      id: "blr-civic-ready",
      label: "Activate Bengaluru Civic Mobility & Utility Sync",
      description:
        "Link updated Aadhaar + Seva Sindhu profile for BMTC smart pass, BESCOM tenant registration, and complete Bengaluru citizen onboarding.",
      category: "BBMP / Civic Services",
      status: "locked",
      requiredDocs: [
        "Updated e-Aadhaar PDF",
        "Seva Sindhu Acknowledgement ID",
        "BESCOM Account ID / BMTC Pass Form",
      ],
      estDays: 1,
      draftedTemplate: `BENGALURU CITIZEN ONBOARDING COMPLETION PACK (${PROJECT_NAME})\n\nVerified Identifiers:\n- Local Address Proof: Active\n- Aadhaar SSUP: Updated\n- Corporate Salary KYC & NPCI DBT: Seeded\n- Karnataka Seva Sindhu Profile: Verified\nReady for BMTC / BESCOM / DigiLocker instant pulls.`,
      position: { x: 0, y: 0 },
    },
  ];

  const rawEdges: GraphEdge[] = [
    {
      id: "e-b1-b3",
      source: "blr-rent-estamp",
      target: "blr-doc-preflight",
      reason: "Lease required for PoA audit",
    },
    {
      id: "e-b2-b3",
      source: "blr-hr-bonafide",
      target: "blr-doc-preflight",
      reason: "HR letter cross-checked against ID",
    },
    {
      id: "e-b3-b4",
      source: "blr-doc-preflight",
      target: "blr-aadhaar-ssup",
      reason: "Audited PoA unlocks UIDAI SSUP",
    },
    {
      id: "e-b3-b5",
      source: "blr-doc-preflight",
      target: "blr-bank-kyc",
      reason: "Verified HR + PoA unlocks Salary KYC",
    },
    {
      id: "e-b4-b6",
      source: "blr-aadhaar-ssup",
      target: "blr-seva-sindhu",
      reason: "Updated Aadhaar unlocks e-KYC",
    },
    {
      id: "e-b5-b6",
      source: "blr-bank-kyc",
      target: "blr-seva-sindhu",
      reason: "NPCI-seeded bank required for DBT",
    },
    {
      id: "e-b6-b7",
      source: "blr-seva-sindhu",
      target: "blr-civic-ready",
      reason: "Seva Sindhu sync activates civic IDs",
    },
  ];

  const evaluated = recomputeGraphStates(withAlternatives(rawNodes), rawEdges);
  const laidOut = layoutGraphNodes(evaluated, rawEdges, "LR");

  return {
    id: "demo-bengaluru-relocation",
    title: "Bengaluru Student-to-First-Job Relocation & Civic Setup",
    scenarioPrompt: DEMO_PRESET_CARDS[1].prompt,
    presetKey: "bengaluru-relocation",
    estimatedDaysSaved: calculateEstimatedDaysSaved(laidOut, rawEdges),
    readinessScore: calculateReadinessScore(laidOut),
    nodes: laidOut,
    edges: rawEdges,
  };
}

export function getDemoWorkflowByKeyOrId(keyOrId: string): WorkflowData | null {
  if (
    keyOrId === "hospital-recovery" ||
    keyOrId === "demo-hospital-recovery"
  ) {
    return buildHospitalWorkflow();
  }
  if (
    keyOrId === "bengaluru-relocation" ||
    keyOrId === "demo-bengaluru-relocation"
  ) {
    return buildBengaluruWorkflow();
  }
  return null;
}

/**
 * Intelligent deterministic fallback rerouter for Offline/Cached Demo Mode
 * (or when Gemini API is unreachable during venue Wi-Fi drops).
 */
export function getCachedReroute(params: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  blockedNodeId: string;
  blockerReason: string;
}): {
  nodes: GraphNode[];
  edges: GraphEdge[];
  injectedNodeIds: string[];
  explanation: string;
  readinessScore: number;
} {
  const { nodes, edges, blockedNodeId, blockerReason } = params;
  const lower = blockerReason.toLowerCase();
  const suffix = Date.now().toString(36).slice(-4);

  let recoveryNodes: GraphNode[];
  let newEdges: GraphEdge[];
  let explanation: string;

  if (lower.includes("stamp") || lower.includes("discharge") || lower.includes("hospital")) {
    const r1Id = `rec-mrd-attest-${suffix}`;
    const r2Id = `rec-cmo-counter-${suffix}`;
    recoveryNodes = [
      {
        id: r1Id,
        label: "Request Emergency MRD Seal & Doctor KMC Stamp",
        description:
          "Visit the hospital Medical Records Desk with IPD slip to obtain an official wet-ink seal, treating consultant KMC registration number, and signed corrigendum.",
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "Unstamped Discharge Summary Copy",
          "IPD Admission Slip & Patient Aadhaar",
        ],
        estDays: 1,
        draftedTemplate: `To,\nThe Medical Superintendent / MRD In-Charge,\n[Hospital Name]\n\nSubject: Urgent Request for Official Hospital Stamp & Treating Doctor KMC Counter-Signature\n\nRespected Sir/Madam,\n\nThe discharge summary issued on [DATE] for patient [PATIENT_NAME] (IPD No: [IPD_NUMBER]) lacks the official hospital seal / KMC registration stamp, which triggers automatic TPA rejection under IRDAI guidelines. Kindly affix the official MRD seal and counter-signature today.\n\nSincerely,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
      {
        id: r2Id,
        label: "Attach Signed Self-Declaration & TPA Condonation Note",
        description:
          "Attach a signed TPA query-prevention covering note explaining the stamped corrigendum so claim adjudication does not flag a duplicate document.",
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "Freshly Stamped Discharge Summary",
          "Signed Policyholder Covering Note",
        ],
        estDays: 1,
        draftedTemplate: `To,\nThe Claims Adjudication Officer,\n[TPA / Insurer Name]\n\nSubject: Covering Note for Stamped Discharge Summary Corrigendum\n\nPlease find enclosed the officially stamped and KMC-attested Discharge Summary obtained from the hospital MRD desk to replace the earlier unstamped discharge copy.\n\nPolicy No: [POLICY_NUMBER]\nGenerated via ${PROJECT_NAME}`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
    ];
    newEdges = [
      {
        id: `e-${r1Id}-${r2Id}`,
        source: r1Id,
        target: r2Id,
        reason: "Stamped copy unlocks covering note",
        isRecoveryEdge: true,
      },
      {
        id: `e-${r2Id}-${blockedNodeId}`,
        source: r2Id,
        target: blockedNodeId,
        reason: "Resolves unstamped discharge blocker",
        isRecoveryEdge: true,
      },
    ];
    explanation =
      "Added 2 backup steps to get your hospital seal & covering note so your claim won't be rejected.";
  } else if (lower.includes("address") || lower.includes("rent") || lower.includes("landlord")) {
    const r1Id = `rec-pg-notary-${suffix}`;
    const r2Id = `rec-gazetted-cert-${suffix}`;
    recoveryNodes = [
      {
        id: r1Id,
        label: "Obtain Employer HR / PG Warden Address Declaration",
        description:
          "Secure an official company letterhead residence certificate or signed PG hostel occupancy receipt containing your full Bengaluru address and PIN.",
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "Employee ID / College ID",
          "PG Rent Receipts (Last 2 Months)",
          "Aadhaar Card",
        ],
        estDays: 1,
        draftedTemplate: `To,\nThe HR Operations Manager / PG Warden,\n[Organization / Hostel Name], Bengaluru\n\nSubject: Request for Signed Local Residence Confirmation Certificate\n\nDear Sir/Madam,\n\nSince a registered rental agreement is currently unavailable, please issue a signed local residence confirmation on official letterhead stating that [APPLICANT_NAME] resides at [LOCAL_ADDRESS] for UIDAI/Bank verification.\n\nRegards,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
      {
        id: r2Id,
        label: "Execute UIDAI Standard Certificate (Gazetted Officer)",
        description:
          "Fill UIDAI's official 'Certificate for Aadhaar Enrolment/Update' form and get it attested with seal by a Gazetted Officer Group A/B or recognized institution head.",
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "UIDAI Standard Certificate Form (Annexure I)",
          "Passport Photo & Employer/PG Declaration",
        ],
        estDays: 2,
        draftedTemplate: `UIDAI ANNEXURE-I RECOVERY CHECKLIST (${PROJECT_NAME})\n\n1. Print official UIDAI Certificate for Address Update.\n2. Fill fields in BLOCK letters with zero overwriting.\n3. Obtain Gazetted Officer Group A/B cross-signature across photograph + official designation stamp.\n4. Valid for 3 months from date of issue on myAadhaar SSUP.`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
    ];
    newEdges = [
      {
        id: `e-${r1Id}-${r2Id}`,
        source: r1Id,
        target: r2Id,
        reason: "Residence proof supports Gazetted attestation",
        isRecoveryEdge: true,
      },
      {
        id: `e-${r2Id}-${blockedNodeId}`,
        source: r2Id,
        target: blockedNodeId,
        reason: "Alternate legal PoA unblocks step",
        isRecoveryEdge: true,
      },
    ];
    explanation =
      "Added 2 alternate address proof steps (Employer/PG letter + Gazetted Officer certificate) so you can keep moving.";
  } else {
    const r1Id = `rec-affidavit-${suffix}`;
    const r2Id = `rec-grievance-${suffix}`;
    recoveryNodes = [
      {
        id: r1Id,
        label: "Draft Notarized One-and-Same-Person / Fact Affidavit",
        description:
          `Prepare an INR 100 Karnataka e-Stamp notarized affidavit addressing "${blockerReason}" so public portals accept an alternate verified declaration.`,
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "INR 100 e-Stamp Paper",
          "Primary Govt Photo ID (Aadhaar / PAN)",
          "Supporting Secondary Proof",
        ],
        estDays: 1,
        draftedTemplate: `NOTARIZED AFFIDAVIT DRAFT (${PROJECT_NAME})\n\nI, [APPLICANT_NAME], S/o D/o [PARENT_NAME], residing at [ADDRESS], do hereby solemnly affirm and declare on oath regarding the discrepancy/blocker: "${blockerReason}". All supporting records belong to one and the same individual.\n\nDeponent Signature: ______________\nVerified before Notary Public, Bengaluru.`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
      {
        id: r2Id,
        label: "Submit Escalation & Verification Memo to Nodal Desk",
        description:
          "Attach the notarized affidavit and submit a documented receipted memo to the institutional Nodal Officer to unlock downstream processing.",
        category: "Legal Recovery Path",
        status: "locked",
        requiredDocs: [
          "Notarized Affidavit Original",
          "Photocopy of Blocked Application Receipt",
        ],
        estDays: 2,
        draftedTemplate: `To,\nThe Nodal Grievance Officer,\n[Department / Institution Name]\n\nSubject: Submission of Alternate Legal Verification to Resolve Blocker\n\nRespected Sir/Madam,\n\nIn reference to blocker "${blockerReason}", please find attached my notarized declaration and verified identity records. Kindly clear the hold on my application.\n\nRegards,\n[APPLICANT_NAME]\nGenerated via ${PROJECT_NAME}`,
        position: { x: 0, y: 0 },
        isRecoveryNode: true,
      },
    ];
    newEdges = [
      {
        id: `e-${r1Id}-${r2Id}`,
        source: r1Id,
        target: r2Id,
        reason: "Affidavit enables Nodal escalation",
        isRecoveryEdge: true,
      },
      {
        id: `e-${r2Id}-${blockedNodeId}`,
        source: r2Id,
        target: blockedNodeId,
        reason: "Nodal clearance unblocks step",
        isRecoveryEdge: true,
      },
    ];
    explanation = `Added 2 backup steps (notarized declaration + officer memo) to help resolve: "${blockerReason}".`;
  }

  const merged = applyRecoverySubgraph({
    nodes,
    edges,
    blockedNodeId,
    blockerReason,
    recoveryNodes,
    newEdges,
  });

  return {
    ...merged,
    explanation,
  };
}

/**
 * Deterministic Vision Audit fixture for Cached Demo Mode.
 */
export function getCachedAuditResult(
  nodeLabel: string,
  fileNames: string[],
  labels: string[] = []
): AuditResult {
  const doc1 = fileNames[0] || "Aadhaar_Card.png";
  const doc2 = fileNames[1] || "Institutional_Certificate.png";
  const name1 = labels[0] || "Aadhaar Card";
  const name2 = labels[1] || "Supporting Certificate";

  return {
    riskLevel: "HIGH",
    riskScore: 84,
    summary: `Pre-flight Vision audit for "${nodeLabel}" detected a critical Name expansion mismatch and partial Address PIN discrepancy between ${doc1} and ${doc2}. Submitting as-is carries an 84% risk of automated portal/TPA rejection.`,
    documentChecks: [
      {
        label: name1,
        detectedType: "Aadhaar Card",
        isExpectedType: true,
        isReadable: true,
        note: "Looks like a clear Aadhaar card.",
      },
      {
        label: name2,
        detectedType: "Hospital Discharge Summary",
        isExpectedType: true,
        isReadable: true,
        note: "Readable, but the name is abbreviated.",
      },
    ],
    mismatches: [
      {
        field: "Name",
        status: "MISMATCH",
        doc1Value: "Rohan Kumar",
        doc2Value: "Rohan K.",
        doc1Name: name1,
        doc2Name: name2,
        severity: "CRITICAL",
        note: "Abbreviated surname initial ('K.') on Document 2 does not match full legal name ('Kumar') on primary Aadhaar ID. Automated KYC & TPA portals flag initial mismatches.",
      },
      {
        field: "DOB",
        status: "MATCH",
        doc1Value: "14/08/2001",
        doc2Value: "14-08-2001",
        doc1Name: name1,
        doc2Name: name2,
        severity: "LOW",
        note: "Date of Birth matches across both uploaded documents (formatting variance only).",
      },
      {
        field: "Address",
        status: "MISMATCH",
        doc1Value: "Indiranagar, Bengaluru 560038",
        doc2Value: "Koramangala, Bengaluru 560034",
        doc1Name: name1,
        doc2Name: name2,
        severity: "HIGH",
        note: "Locality and PIN code differ between documents; requires local address addendum or updated PoA before submission.",
      },
      {
        field: "Expiry",
        status: "MATCH",
        doc1Value: "Valid (Lifetime Govt ID)",
        doc2Value: "Issued within last 30 days",
        doc1Name: name1,
        doc2Name: name2,
        severity: "LOW",
        note: "Both documents fall within institutional validity windows.",
      },
    ],
    recommendedActions: [
      "Click 'Stuck?' on this step to automatically add a 1-day Notarized Affidavit step to your plan.",
      "Request the issuing desk to expand 'Rohan K.' to 'Rohan Kumar' or attach a signed corrigendum slip.",
      "Attach an e-Stamped local rent agreement or HR bonafide letter to bridge the 560038 vs 560034 Bengaluru PIN difference.",
    ],
    auditedAt: new Date().toISOString(),
    isDemoResponse: true,
  };
}
