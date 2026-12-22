export interface SecretSummary {
  id: string;
  name: string;
  current_version: number;
  category_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  created_at: string;
}
