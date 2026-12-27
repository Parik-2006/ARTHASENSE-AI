-- Documented release facts are independent of a bulk API retrieval.
-- Rollback in dependency order: drop both views, then publication_evidence.
CREATE TABLE publication_evidence (
    observation_id bigint REFERENCES observations(id) ON DELETE CASCADE,
    published_at timestamptz NOT NULL,
    classification text NOT NULL CHECK (classification IN ('provisional','quick','quarterly','revised','final')),
    document_url text NOT NULL CHECK (document_url LIKE 'https://%'),
    next_release date,
    PRIMARY KEY (observation_id, published_at),
    CHECK (next_release IS NULL OR next_release > (published_at AT TIME ZONE 'Asia/Kolkata')::date)
);

CREATE VIEW headline_provenance AS
WITH heads(code,target) AS (VALUES
 ('mospi.nas.2022-23.india.gdp.real.level','gdp:current'),
 ('mospi.cpi.2024.current.all_india.combined.general.index','cpi:current'),
 ('mospi.wpi.2022-23.india.all_commodities.index','wpi:2022-23'),
 ('mospi.iip.2022-23.india.general.index','iip:2022-23')
)
SELECT s.indicator,s.base_year,s.frequency,o.period_date,o.value,r.retrieved_at,
       p.published_at,p.classification,p.next_release,
       (SELECT max(finished_at) FROM ingestion_runs WHERE indicator=h.target
         AND status IN ('success','no_change') AND error IS NULL) AS checked_at,
       (SELECT count(*) FROM observation_revisions WHERE series_id=s.id) AS revised_periods,
       (SELECT status FROM ingestion_runs WHERE indicator=h.target ORDER BY id DESC LIMIT 1) AS check_status
FROM heads h JOIN series s ON s.code=h.code
CROSS JOIN LATERAL (
 SELECT ob.* FROM observations ob JOIN releases rel ON rel.id=ob.release_id
 WHERE ob.series_id=s.id AND rel.release_key !~* '^synthetic'
 ORDER BY ob.period_date DESC,rel.retrieved_at DESC,rel.id DESC LIMIT 1
) o JOIN releases r ON r.id=o.release_id
LEFT JOIN LATERAL (SELECT * FROM publication_evidence WHERE observation_id=o.id
                   ORDER BY published_at DESC LIMIT 1) p ON true
WHERE EXISTS (SELECT 1 FROM source_artifacts a WHERE a.release_id=r.id AND a.http_status=200);

-- One row per subsequent observed vintage. First seen locally need not be first published.
CREATE VIEW prospective_outcomes AS
SELECT fr.id AS run_id,fr.created_at AS issued_at,f.target_date,f.point_forecast,
       a.release_key,a.retrieved_at,a.value AS observed,a.published_at,a.classification,
       CASE WHEN a.value IS NULL THEN 'pending'
            WHEN a.published_at IS NULL THEN 'publication_unverified'
            WHEN a.published_at<=fr.created_at THEN 'already_published'
            WHEN a.classification IN ('final','revised') THEN 'revised_actual'
            ELSE 'published_estimate' END AS status,
       CASE WHEN a.published_at>fr.created_at THEN f.point_forecast-a.value END AS signed_error
FROM forecast_runs fr JOIN forecasts f ON f.run_id=fr.id
LEFT JOIN LATERAL (
 SELECT r.release_key,r.retrieved_at,o.value,p.published_at,p.classification
 FROM observations o JOIN releases r ON r.id=o.release_id
 LEFT JOIN publication_evidence p ON p.observation_id=o.id
 WHERE o.series_id=fr.series_id AND o.period_date=f.target_date AND r.release_key !~* '^synthetic'
 AND EXISTS (SELECT 1 FROM source_artifacts sa WHERE sa.release_id=r.id)
) a ON true
WHERE fr.kind='forecast' AND fr.status='completed' AND fr.configuration ? 'input_releases'
 AND f.target_date>fr.training_cutoff;
