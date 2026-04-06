export type IssueStatus = 'Reported' | 'Validated' | 'Resolved' | 'Hazard';

export interface Comment {
  id: string;
  author: string;
  authorUid: string;
  text: string;
  timestamp: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  category: 'Roads' | 'Sanitation' | 'Lighting' | 'Parks';
  upvotes: number;
  upvotedBy?: string[];
  author: string;
  authorUid: string;
  timestamp: string;
  imageUrl?: string;
  warden?: string;
  comments?: Comment[];
  resolutionEvidence?: string;
}
