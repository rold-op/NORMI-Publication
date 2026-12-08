-- Enable Supabase Realtime postgres_changes for public.claiming_logs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'claiming_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.claiming_logs;
  END IF;
END $$;
