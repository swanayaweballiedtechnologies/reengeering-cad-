export type SwanovaPageId =
  | 'home'
  | 'features'
  | 'ai-studio'
  | 'fashion-cad'
  | '3d-design'
  | 'downloads'
  | 'pricing'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'licensing-policy';

export type BillingCycle = 'monthly' | 'annual' | 'perpetual';

export type EnquiryCategory =
  | 'Product Demo'
  | 'Software Purchase'
  | 'Pricing'
  | 'Enterprise Deployment'
  | 'Database Integration'
  | 'Partnership'
  | 'Technical Support'
  | 'General Enquiry';

export const ENQUIRY_CATEGORIES: EnquiryCategory[] = [
  'Product Demo',
  'Software Purchase',
  'Pricing',
  'Enterprise Deployment',
  'Database Integration',
  'Partnership',
  'Technical Support',
  'General Enquiry',
];

export type EnquiryStatus = 'new' | 'contacted' | 'qualified' | 'closed';

export interface EnquirySubmissionPayload {
  fullName: string;
  organization: string;
  email: string;
  whatsappNumber: string;
  country: string;
  category: EnquiryCategory;
  message: string;
  consentAccepted: boolean;
  /** Honeypot anti-spam field — must remain empty */
  websiteUrl?: string;
  /** Client challenge answer verification */
  spamAnswer?: string;
  spamExpected?: number;
}

export interface EnquiryRecord {
  id: string;
  fullName: string;
  organization: string;
  email: string;
  whatsappNumber: string;
  country: string;
  category: EnquiryCategory;
  message: string;
  consentAccepted: boolean;
  status: EnquiryStatus;
  internalNotes: string;
  emailDispatched: boolean;
  notificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PricingPlanConfig {
  id: 'starter' | 'professional' | 'enterprise';
  name: string;
  tagline: string;
  audience: string;
  highlighted?: boolean;
  deviceLimit: number;
  monthlyLabel: string;
  annualLabel: string;
  perpetualLabel: string;
  features: string[];
  updatedAt: string;
}

export type ReleaseStatus = 'coming_soon' | 'available';

export interface ReleaseFormatOption {
  id: string;
  label: string;
  ext: string;
  sizeLabel: string;
  downloadUrl: string;
  recommended?: boolean;
}

export interface PlatformReleaseConfig {
  platformId:
    | 'windows'
    | 'macos'
    | 'ubuntu-debian'
    | 'fedora'
    | 'android'
    | 'ios'
    | 'web';
  platformName: string;
  architectures: string;
  version: string;
  status: ReleaseStatus;
  downloadUrl: string;
  sha256?: string;
  formats?: ReleaseFormatOption[];
  requirements: string;
  releaseNotes: string;
  installSteps: string[];
  updatedAt: string;
}

export interface SiteContentConfig {
  productName: string;
  tagline: string;
  parentCompany: string;
  heroHeadline: string;
  heroSubheadline: string;
  aboutSummary: string;
  contactEmail: string;
  whatsappNumber: string;
  instagramHandle: string;
  analyticsEnabled: boolean;
  updatedAt: string;
}

export interface AnalyticsSummary {
  totalPageViews: number;
  demoCtaClicks: number;
  enquiriesSubmitted: number;
  topPages: { page: string; count: number }[];
  recentEvents: {
    id: string;
    eventType: string;
    page: string;
    timestamp: string;
  }[];
}
