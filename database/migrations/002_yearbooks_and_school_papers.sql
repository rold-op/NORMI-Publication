-- ============================================================================
-- 002_create_publications_tables.sql
-- Yearbooks, School Papers (The Norminian), and Editorial Audit Logs
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'yearbook_status') THEN
    CREATE TYPE public.yearbook_status AS ENUM (
      'Drafting',
      'Layout Review',
      'For Printing',
      'Published'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'paper_category') THEN
    CREATE TYPE public.paper_category AS ENUM (
      'Campus Newspaper',
      'Literary Folio',
      'Official Magazine',
      'Special Supplement'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'paper_status') THEN
    CREATE TYPE public.paper_status AS ENUM (
      'Layouting',
      'Copyediting',
      'Published'
    );
  END IF;
END $$;

-- Table 3: yearbooks
CREATE TABLE IF NOT EXISTS public.yearbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_year VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  theme VARCHAR(250),
  scope VARCHAR(100) NOT NULL DEFAULT 'All Graduating Tiers',
  status public.yearbook_status NOT NULL DEFAULT 'Drafting',
  pages INT NOT NULL DEFAULT 0 CHECK (pages >= 0),
  editor_in_chief VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_yearbooks_updated_at ON public.yearbooks;
CREATE TRIGGER trg_yearbooks_updated_at
  BEFORE UPDATE ON public.yearbooks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Table 4: school_papers
CREATE TABLE IF NOT EXISTS public.school_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  volume_issue VARCHAR(60) NOT NULL,
  school_year VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  headline VARCHAR(300) NOT NULL,
  category public.paper_category NOT NULL DEFAULT 'Campus Newspaper',
  pages INT NOT NULL DEFAULT 8 CHECK (pages > 0),
  release_date DATE,
  managing_editor VARCHAR(150) NOT NULL,
  status public.paper_status NOT NULL DEFAULT 'Layouting',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_volume_issue_category UNIQUE (volume_issue, category)
);

DROP TRIGGER IF EXISTS trg_school_papers_updated_at ON public.school_papers;
CREATE TRIGGER trg_school_papers_updated_at
  BEFORE UPDATE ON public.school_papers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Table 5: editorial_audit_logs
CREATE TABLE IF NOT EXISTS public.editorial_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  actor_name VARCHAR(150) NOT NULL DEFAULT 'Editorial Office',
  action TEXT NOT NULL,
  action_type VARCHAR(60) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_editorial_audit_logs_created_at
  ON public.editorial_audit_logs (created_at DESC);
