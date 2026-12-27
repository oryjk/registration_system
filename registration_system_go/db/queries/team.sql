-- name: GetTeamByID :one
SELECT id, name, description, logo_url, captain_id, status, created_at, updated_at
FROM teams
WHERE id = $1;

-- name: CreateTeam :one
INSERT INTO teams (name, description, status)
VALUES ($1, $2, 'active')
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.status, teams.created_at, teams.updated_at;

-- 用户侧创建球队：带队长与可选入队口令（bcrypt 哈希）。
-- name: CreateTeamWithCaptain :one
INSERT INTO teams (name, description, join_password_hash, captain_id, status)
VALUES ($1, $2, $3, $4, 'active')
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.join_password_hash, teams.status, teams.created_at, teams.updated_at;

-- 名称查重只对 active 球队生效：dissolved/frozen 球队保留行以维持历史比赛引用，
-- 解散后允许同名新建一支新球队。
-- name: FindTeamByName :one
SELECT id, name, description, logo_url, captain_id, join_password_hash, status, created_at, updated_at
FROM teams
WHERE name = $1
  AND status = 'active';

-- 用户侧加入球队：仅搜索 active 球队，按活跃度（组织比赛数、成员数）降序返回。
-- name: SearchActiveTeamsByKeyword :many
SELECT t.id,
       t.name,
       t.description,
       t.logo_url,
       t.captain_id,
       t.status,
       t.credit_score,
       t.vip_until,
       t.vip_credits,
       t.created_at,
       t.updated_at,
       (SELECT count(*) FROM team_members tm WHERE tm.team_id = t.id AND tm.status = 'active')::bigint AS member_count,
       (SELECT count(*) FROM matches m WHERE m.host_team_id = t.id AND m.status <> 'cancelled')::bigint AS organized_match_count
FROM teams t
WHERE t.status = 'active'
  AND (sqlc.arg('keyword')::text = '' OR replace(t.name, '悅', '悦') ILIKE '%' || replace(sqlc.arg('keyword')::text, '悅', '悦') || '%')
ORDER BY organized_match_count DESC, member_count DESC, t.name, t.id
LIMIT 50 OFFSET sqlc.arg('result_offset')::int;

-- name: GetTeamJoinPasswordHash :one
SELECT join_password_hash
FROM teams
WHERE id = $1;

-- 队长/领队或管理员更新入队口令：hash 为 NULL 表示清除（开放加入）。
-- name: UpdateTeamJoinPasswordHash :one
UPDATE teams
SET join_password_hash = $2,
    updated_at         = NOW()
WHERE id = $1
RETURNING teams.id;

-- 重新加入：历史成员（inactive）恢复为 active 普通队员。
-- name: ReactivateTeamMember :execrows
UPDATE team_members
SET role    = 'member',
    status  = 'active',
    updated_at = NOW()
WHERE team_id = $1
  AND user_id = $2
  AND status <> 'active';

-- name: GetActiveTeamMember :one
SELECT id, team_id, user_id, role, status, joined_at, created_at, updated_at
FROM team_members
WHERE team_id = $1
  AND user_id = $2
  AND status = 'active';

-- name: ListActiveUserTeams :many
SELECT t.id,
       t.name,
       t.description,
       t.logo_url,
       t.captain_id,
       t.status,
       tm.role AS member_role,
       tm.joined_at,
       t.created_at,
       t.updated_at,
       (SELECT COUNT(*) FROM team_members cm
         WHERE cm.team_id = t.id AND cm.status = 'active') AS member_count
FROM team_members tm
JOIN teams t ON t.id = tm.team_id
WHERE tm.user_id = $1
  AND tm.status = 'active'
  AND t.status = 'active'
ORDER BY tm.joined_at DESC, t.id;

-- name: ListTeams :many
SELECT t.id,
       t.name,
       t.description,
       t.logo_url,
       t.captain_id,
       t.status,
       t.created_at,
       t.updated_at,
       u.nickname AS captain_nickname,
       u.avatar_url AS captain_avatar_url,
       u.real_name AS captain_real_name,
       (SELECT count(*) FROM team_members tm
        WHERE tm.team_id = t.id AND tm.status <> 'removed') AS member_count
FROM teams t
LEFT JOIN users u ON u.id = t.captain_id
WHERE sqlc.narg('status')::text IS NULL AND t.status <> 'deleted'
   OR t.status = sqlc.narg('status')::text
ORDER BY t.name, t.id;

-- name: UpdateTeam :one
UPDATE teams
SET name = $2,
    description = $3,
    status = $4,
    updated_at = NOW()
WHERE id = $1
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.status, teams.created_at, teams.updated_at;

-- name: UpdateTeamProfile :one
UPDATE teams
SET name = $2,
    description = $3,
    logo_url = $4,
    updated_at = NOW()
WHERE id = $1
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.status, teams.created_at, teams.updated_at;

-- name: ActiveUserExists :one
SELECT EXISTS (
    SELECT 1
    FROM users u
    WHERE u.id = $1
      AND u.status = 'active'
) AS exists;

-- name: DeleteTeam :execrows
DELETE FROM teams
WHERE id = $1;

-- 阻碍硬删除的引用总数（比赛主/客队、约队申请、报名组、队费订单）。
-- 大于 0 时硬删除会被外键拒绝，需走软删除或拒绝操作。
-- name: CountTeamReferences :one
SELECT
    (SELECT count(*) FROM matches m WHERE m.host_team_id = $1 OR m.away_team_id = $1) +
    (SELECT count(*) FROM match_team_applications a WHERE a.applicant_team_id = $1) +
    (SELECT count(*) FROM match_registration_groups g WHERE g.team_id = $1) +
    (SELECT count(*) FROM payment_orders p WHERE p.team_id = $1) AS total;

-- 管理端删除有历史引用的已解散球队：转为 deleted 软删除。
-- 仅 dissolved 状态可转入，避免误删在运营球队。
-- name: SoftDeleteTeam :execrows
UPDATE teams
SET status = 'deleted',
    updated_at = NOW()
WHERE id = $1
  AND status = 'dissolved';

-- 用户侧解散球队：软删除，保留球队行以维持历史比赛/申请/支付数据的引用。
-- 仅 active 状态可解散，避免对已解散/冻结球队重复操作。
-- name: DissolveTeam :execrows
UPDATE teams
SET status = 'dissolved',
    updated_at = NOW()
WHERE id = $1
  AND status = 'active';

-- 解散前的引用校验：球队作为主/客队的未结束比赛（ended/cancelled 不阻塞）。
-- name: FindDissolveBlockingMatches :many
SELECT m.id,
       m.name,
       m.status,
       (m.host_team_id = $1) AS is_host
FROM matches m
WHERE (m.host_team_id = $1 OR m.away_team_id = $1)
  AND m.status IN ('registering', 'ongoing')
ORDER BY m.start_time, m.id;

-- 解散前的引用校验：本队提交且仍未了结的约队申请（pending/selected）。
-- 只看未结束比赛上的申请：已结束/已取消比赛上的申请属于历史数据，撤回接口也不再受理。
-- name: FindDissolveBlockingApplications :many
SELECT a.id,
       a.match_id,
       a.status,
       m.name AS match_name
FROM match_team_applications a
JOIN matches m ON m.id = a.match_id
WHERE a.applicant_team_id = $1
  AND a.status IN ('pending', 'selected')
  AND m.status IN ('registering', 'ongoing')
ORDER BY m.start_time, a.created_at, a.id;

-- name: ListTeamMembers :many
-- 管理端成员视图默认按加入时间升序（最早加入在前）；同一时刻加入按 user_id 稳定排序。
SELECT tm.id,
       tm.team_id,
       tm.user_id,
       tm.role,
       tm.status,
       tm.joined_at,
       tm.balance_cents,
       tm.is_paid_member,
       tm.last_recharge_at,
       u.nickname,
       u.avatar_url,
       u.real_name,
       u.phone_number
FROM team_members tm
JOIN users u ON u.id = tm.user_id
WHERE tm.team_id = $1
  AND tm.status <> 'removed'
ORDER BY
    tm.joined_at,
    tm.user_id;

-- name: FindTeamMembership :one
SELECT tm.id, tm.team_id, tm.user_id, tm.role, tm.status, tm.joined_at
FROM team_members tm
WHERE tm.team_id = $1
  AND tm.user_id = $2;

-- name: UpdateTeamMemberPaidMembership :execrows
-- 仅支持手动切换付费会员标记；余额与充值时间由充值/消费/冲正动作维护，不再直接设置。
UPDATE team_members
SET is_paid_member = sqlc.arg('is_paid_member'),
    updated_at = NOW()
WHERE team_id = sqlc.arg('team_id') AND user_id = sqlc.arg('user_id')
  AND status <> 'removed';

-- name: ListAppTeamMembers :many
-- 年度出勤次数保持与统计页出勤排名（北京时间年初至今天）一致。
WITH team_matches AS (
    SELECT hg.id, hg.team_id
    FROM match_registration_groups hg
    JOIN matches hm ON hm.id = hg.match_id
    WHERE hg.kind IN ('host_team', 'guest_team') AND hg.team_id = $1
      AND hm.status <> 'cancelled'
      AND (hm.status = 'ended' OR hm.end_time <= (NOW() AT TIME ZONE 'utc'))
      AND hm.start_time >= ((date_trunc('year', NOW() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC')
      AND hm.start_time < (((date_trunc('day', NOW() AT TIME ZONE 'Asia/Shanghai') + INTERVAL '1 day') AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC')
), team_attendance AS (
    SELECT ht.team_id, hr.user_id,
           COUNT(hr.id) FILTER (WHERE hr.status = 'attending')::bigint AS attended_count,
           COUNT(hr.id) FILTER (WHERE hr.status = 'leave')::bigint AS leave_count,
           COUNT(hr.id)::bigint AS registered_count
    FROM team_matches ht
    JOIN match_registrations hr ON hr.group_id = ht.id AND hr.status <> 'cancelled'
    GROUP BY ht.team_id, hr.user_id
), team_attendance_ranks AS (
    SELECT tm.team_id, tm.user_id,
           ROW_NUMBER() OVER (PARTITION BY tm.team_id ORDER BY
               ta.attended_count DESC, ta.leave_count ASC,
               ta.registered_count DESC, tm.joined_at ASC, tm.user_id ASC) AS attendance_rank
    FROM team_members tm
    JOIN team_attendance ta ON ta.team_id = tm.team_id AND ta.user_id = tm.user_id
    WHERE tm.status = 'active' AND ta.attended_count > 0
    -- 同队比赛总数相同：registered_count DESC 等价于排名页 unregistered_count ASC。
)
SELECT tm.user_id,
       u.nickname,
       u.avatar_url,
       u.real_name,
       tm.role,
       tm.status,
       tm.joined_at,
       tm.balance_cents,
       tm.is_paid_member,
       tm.last_recharge_at,
       COALESCE(ta.attended_count, 0)::bigint AS attended_count,
       COALESCE(tar.attendance_rank, 0)::bigint AS attendance_rank,
       COALESCE(ps.participation_points, 0)::bigint AS participation_points,
       COALESCE(cps.participation_points, 0)::bigint AS cumulative_participation_points,
       COALESCE(ps.participation_rank, 0)::bigint AS participation_rank
FROM team_members tm
JOIN users u ON u.id = tm.user_id
LEFT JOIN team_attendance ta ON ta.user_id = tm.user_id
LEFT JOIN team_attendance_ranks tar ON tar.team_id = tm.team_id AND tar.user_id = tm.user_id
LEFT JOIN team_participation_ranks ps ON ps.team_id=tm.team_id AND ps.user_id=tm.user_id
 AND ps.score_year=EXTRACT(YEAR FROM NOW() AT TIME ZONE 'Asia/Shanghai')::integer
LEFT JOIN team_cumulative_participation_totals cps ON cps.team_id=tm.team_id AND cps.user_id=tm.user_id
WHERE tm.team_id = $1
  AND tm.status <> 'removed'
ORDER BY
    CASE tm.status WHEN 'active' THEN 0 ELSE 1 END,
    CASE tm.role
        WHEN 'captain' THEN 0
        WHEN 'leader' THEN 1
        WHEN 'vice_captain' THEN 2
        ELSE 3
    END,
    tm.joined_at,
    tm.user_id;

-- name: ListTeamMemberCandidates :many
SELECT u.id, u.nickname, u.avatar_url, u.real_name, u.phone_number
FROM users u
WHERE u.status = 'active'
  AND NOT EXISTS (
      SELECT 1
      FROM team_members tm
      WHERE tm.team_id = $1
        AND tm.user_id = u.id
        AND tm.status <> 'removed'
  )
  AND (
      sqlc.arg('search')::text = ''
      OR u.nickname ILIKE '%' || sqlc.arg('search')::text || '%'
      OR u.real_name ILIKE '%' || sqlc.arg('search')::text || '%'
      OR u.phone_number ILIKE '%' || sqlc.arg('search')::text || '%'
      OR u.id::text = sqlc.arg('search')::text
  )
ORDER BY u.nickname, u.id
LIMIT sqlc.arg('limit');

-- name: AddTeamMember :one
INSERT INTO team_members (team_id, user_id, role, status)
VALUES ($1, $2, $3, 'active')
RETURNING id, team_id, user_id, role, status, joined_at, created_at, updated_at;

-- name: UpdateTeamMember :execrows
-- removed 是移除后的账户保留态，不能通过资料编辑改动；恢复走 RestoreRemovedTeamMember。
UPDATE team_members
SET role = $3,
    status = $4,
    updated_at = NOW()
WHERE team_id = $1
  AND user_id = $2
  AND status <> 'removed';

-- name: RemoveTeamMember :execrows
-- 软移除：保留成员行及其队费账户（余额/付费会员/充值时间/流水引用），历史结算与待付订单到账仍可核销。
UPDATE team_members
SET status = 'removed',
    updated_at = NOW()
WHERE team_id = $1
  AND user_id = $2
  AND status <> 'removed';

-- name: RestoreRemovedTeamMember :execrows
-- 重新添加被移除成员：恢复 active 并沿用指定角色；余额、付费会员与充值时间保持原值。
UPDATE team_members
SET role = $3,
    status = 'active',
    updated_at = NOW()
WHERE team_id = $1
  AND user_id = $2
  AND status = 'removed';

-- name: CancelMemberUpcomingTeamRegistrations :execrows
-- 移除队员联动：把该队员在本队「未开始」比赛的球队组报名置为 cancelled。
-- 未开始 = 比赛未取消且 start_time 未过；进行中、已完赛、已取消比赛的报名一律保留；
-- 已支付（paid）的报名也不动，避免资金记录不一致。
UPDATE match_registrations r
SET status = 'cancelled',
    cancelled_at = NOW()
WHERE r.user_id = sqlc.arg('user_id')::bigint
  AND r.status IN ('attending', 'leave', 'absent')
  AND r.paid = FALSE
  AND r.group_id IN (
      SELECT g.id
      FROM match_registration_groups g
      JOIN matches m ON m.id = g.match_id
      WHERE g.team_id = sqlc.arg('team_id')::bigint
        AND g.kind IN ('host_team', 'guest_team')
        AND g.status <> 'cancelled'
        AND m.status IN ('registering', 'ongoing')
        AND m.start_time > NOW()
  );

-- name: SetTeamCaptain :one
WITH target AS MATERIALIZED (
    SELECT tm.user_id
    FROM team_members tm
    WHERE tm.team_id = $1
      AND tm.user_id = $2
      AND tm.status = 'active'
), demoted AS (
    UPDATE team_members AS tm
    SET role = 'member',
        updated_at = NOW()
    WHERE tm.team_id = $1
      AND tm.role = 'captain'
      AND tm.user_id <> $2
      AND EXISTS (SELECT 1 FROM target)
), promoted AS (
    UPDATE team_members AS tm
    SET role = 'captain',
        updated_at = NOW()
    WHERE tm.team_id = $1
      AND tm.user_id = $2
      AND tm.status = 'active'
      AND EXISTS (SELECT 1 FROM target)
    RETURNING tm.user_id
)
UPDATE teams
SET captain_id = (SELECT user_id FROM promoted),
    updated_at = NOW()
WHERE teams.id = $1
  AND EXISTS (SELECT 1 FROM promoted)
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.status, teams.created_at, teams.updated_at;

-- name: ClearTeamCaptain :one
WITH demoted AS (
    UPDATE team_members AS tm
    SET role = 'member',
        updated_at = NOW()
    WHERE tm.team_id = $1
      AND tm.role = 'captain'
)
UPDATE teams
SET captain_id = NULL,
    updated_at = NOW()
WHERE teams.id = $1
RETURNING teams.id, teams.name, teams.description, teams.logo_url, teams.captain_id, teams.status, teams.created_at, teams.updated_at;

-- 比赛出勤：口径与首页"已结束"一致——非取消，且（状态已结束或已过结束时间）。
-- 队员报名挂在该队对应的报名组（host_team/guest_team）上；撤销（cancelled）的报名按未报名处理。
-- matches 时间列存 UTC 墙钟，用 (NOW() AT TIME ZONE 'utc') 保持同类型比较，避免会话时区歧义。
-- start_date/end_date 为北京时间纯日期：转换为 UTC 墙钟范围，结束日含整天。

-- name: ListTeamMemberAttendanceRecords :many
SELECT m.id::text AS activity_id,
       m.name AS activity_name,
       m.start_time AS holding_date,
       m.location,
       COALESCE(pp.points, 0)::bigint AS participation_points,
       COALESCE(r.status, 'unknown') AS stand_status,
       COALESCE(r.registration_count, 0) AS registration_count,
       r.updated_at AS operation_time,
       (r.id IS NOT NULL) AS registered
FROM matches m
JOIN match_registration_groups g
  ON g.match_id = m.id
 AND g.kind IN ('host_team', 'guest_team')
 AND g.team_id = $1
LEFT JOIN match_registrations r
  ON r.group_id = g.id
 AND r.user_id = $2
 AND r.status <> 'cancelled'
LEFT JOIN team_participation_points pp ON pp.group_id=g.id AND pp.user_id=$2
WHERE m.status <> 'cancelled'
  AND (m.status = 'ended' OR m.end_time <= (NOW() AT TIME ZONE 'utc'))
  AND (sqlc.narg('start_date')::date IS NULL OR m.start_time >= ((sqlc.narg('start_date')::date::timestamp AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC'))
  AND (sqlc.narg('end_date')::date IS NULL OR m.start_time < (((sqlc.narg('end_date')::date::timestamp + INTERVAL '1 day') AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC'))
ORDER BY m.start_time DESC, m.id;

-- name: ListTeamAttendanceRanking :many
WITH team_matches AS (
    SELECT g.id AS group_id, g.match_id
    FROM match_registration_groups g
    JOIN matches m ON m.id = g.match_id
    WHERE g.kind IN ('host_team', 'guest_team')
      AND g.team_id = $1
      AND m.status <> 'cancelled'
      AND (m.status = 'ended' OR m.end_time <= (NOW() AT TIME ZONE 'utc'))
      AND (sqlc.narg('start_date')::date IS NULL OR m.start_time >= ((sqlc.narg('start_date')::date::timestamp AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC'))
      AND (sqlc.narg('end_date')::date IS NULL OR m.start_time < (((sqlc.narg('end_date')::date::timestamp + INTERVAL '1 day') AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'UTC'))
)
SELECT tm.user_id,
       u.nickname AS user_name,
       u.avatar_url,
       COUNT(*) AS total_count,
       COUNT(r.id) FILTER (WHERE r.status = 'attending') AS attended_count,
       COUNT(r.id) FILTER (WHERE r.status = 'leave') AS leave_count,
       COUNT(r.id) FILTER (WHERE r.status = 'absent') AS late_count,
       COUNT(*) FILTER (WHERE r.id IS NULL) AS unregistered_count,
       COALESCE(SUM(pp.points), 0)::bigint AS participation_points,
       ROW_NUMBER() OVER (ORDER BY COALESCE(SUM(pp.points), 0) DESC,
         COUNT(r.id) FILTER (WHERE r.status = 'attending') DESC,
         tm.joined_at ASC, tm.user_id ASC) AS participation_rank
FROM team_members tm
JOIN users u ON u.id = tm.user_id
CROSS JOIN team_matches t
LEFT JOIN match_registrations r
  ON r.group_id = t.group_id
 AND r.user_id = tm.user_id
 AND r.status <> 'cancelled'
LEFT JOIN team_participation_points pp ON pp.group_id=t.group_id AND pp.user_id=tm.user_id
WHERE tm.team_id = $1
  AND tm.status = 'active'
GROUP BY tm.user_id, u.nickname, u.avatar_url, tm.joined_at
ORDER BY attended_count DESC, leave_count ASC, unregistered_count ASC, tm.joined_at ASC, tm.user_id ASC;

-- name: ListTeamMatchAttendance :many
-- 单场比赛的全队出勤：只含在职（active）成员，已退队成员不展示，按状态分组排序。
SELECT m.id::text AS activity_id,
       m.name AS activity_name,
       m.start_time AS holding_date,
       m.location,
       COALESCE(pp.points, 0)::bigint AS participation_points,
       tm.user_id,
       u.nickname,
       u.avatar_url,
       COALESCE(r.status, 'unknown') AS stand_status,
       COALESCE(r.registration_count, 0) AS registration_count,
       r.updated_at AS operation_time,
       (r.id IS NOT NULL) AS registered
FROM matches m
JOIN match_registration_groups g
  ON g.match_id = m.id
 AND g.kind IN ('host_team', 'guest_team')
 AND g.team_id = $1
JOIN team_members tm ON tm.team_id = $1 AND tm.status = 'active'
JOIN users u ON u.id = tm.user_id
LEFT JOIN match_registrations r
  ON r.group_id = g.id
 AND r.user_id = tm.user_id
 AND r.status <> 'cancelled'
LEFT JOIN team_participation_points pp ON pp.group_id=g.id AND pp.user_id=tm.user_id
WHERE m.id = sqlc.arg('match_id')
  AND m.status <> 'cancelled'
  AND (m.status = 'ended' OR m.end_time <= (NOW() AT TIME ZONE 'utc'))
ORDER BY
    CASE COALESCE(r.status, 'unknown') WHEN 'attending' THEN 0 WHEN 'leave' THEN 1 WHEN 'absent' THEN 2 ELSE 3 END,
    r.updated_at NULLS LAST,
    tm.joined_at,
    tm.user_id;

-- name: GetTeamMembershipState :one
SELECT t.credit_score, t.vip_until, COALESCE(tm.balance_cents, 0) AS my_balance_cents
FROM teams t
LEFT JOIN team_members tm ON tm.team_id = t.id AND tm.user_id = $2
WHERE t.id = $1;

-- name: LeaveTeamMember :execrows
-- 成员自助退出：软删除（status -> left），仅 active 成员可退出；重新加入走 ReactivateTeamMember。
UPDATE team_members
SET status  = 'left',
    updated_at = NOW()
WHERE team_id = $1
  AND user_id = $2
  AND status = 'active';

-- name: GetUserNickname :one
SELECT nickname FROM users WHERE id = $1;

-- name: ListAnnualParticipationPoints :many
-- 无日期过滤，保留每个历史年度与跨年求和能力；包括已离队成员的历史事实。
SELECT score_year, participation_points FROM team_participation_totals
WHERE team_id=$1 AND user_id=$2 ORDER BY score_year DESC;

-- name: CreateHonorShare :one
INSERT INTO team_honor_shares (id,team_id,user_id,score_year)
SELECT sqlc.arg(id), tm.team_id, tm.user_id, sqlc.arg(score_year)
FROM team_members tm JOIN teams t ON t.id=tm.team_id JOIN users u ON u.id=tm.user_id
WHERE tm.team_id=sqlc.arg(team_id) AND tm.user_id=sqlc.arg(user_id)
  AND tm.status='active' AND t.status='active' AND u.status='active'
ON CONFLICT (team_id,user_id,score_year) DO UPDATE SET team_id=EXCLUDED.team_id
RETURNING id;

-- name: FindHonorShare :one
SELECT hs.id,hs.team_id,hs.user_id,hs.score_year,
       t.name AS team_name,t.description AS team_description,t.logo_url AS team_logo_url,
       u.nickname,u.avatar_url,tm.is_paid_member,
       (t.join_password_hash IS NOT NULL)::boolean AS requires_password,
       COALESCE(ps.participation_points,0)::bigint AS participation_points,
       COALESCE(ps.participation_rank,0)::bigint AS participation_rank
FROM team_honor_shares hs
JOIN teams t ON t.id=hs.team_id AND t.status='active'
JOIN users u ON u.id=hs.user_id AND u.status='active'
JOIN team_members tm ON tm.team_id=hs.team_id AND tm.user_id=hs.user_id AND tm.status='active'
LEFT JOIN team_participation_ranks ps ON ps.team_id=hs.team_id AND ps.user_id=hs.user_id AND ps.score_year=hs.score_year
WHERE hs.id=$1;
