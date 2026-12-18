-- Dynamic points: each old result is worth what it would earn now for its
-- recorded duration (see shared/src/points.ts), never less than before.
UPDATE `results` SET `points` = MAX(`points`, CASE `outcome`
  WHEN 'win' THEN 2 + 48 * (MIN(MAX(`seconds`, 60), 1800) - 60) / 1740
  WHEN 'draw' THEN 1 + 24 * (MIN(MAX(`seconds`, 60), 1800) - 60) / 1740
  ELSE 10 * (MIN(MAX(`seconds`, 60), 1800) - 60) / 1740
END);
