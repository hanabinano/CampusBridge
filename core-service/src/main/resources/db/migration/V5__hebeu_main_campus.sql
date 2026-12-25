-- 河北工程大学仅开放主校区。保留可空资料、草稿和业务修改时间，历史审核证据不重写。
ALTER TABLE user_profiles DROP CHECK ck_user_profiles_campus;
ALTER TABLE task_drafts DROP CHECK ck_task_drafts_campus;
ALTER TABLE tasks DROP CHECK ck_tasks_campus;

UPDATE user_profiles SET campus = '主校区', updated_at = updated_at WHERE campus IS NOT NULL;
UPDATE task_drafts SET campus = '主校区', updated_at = updated_at WHERE campus IS NOT NULL;
UPDATE tasks SET campus = '主校区', updated_at = updated_at;

ALTER TABLE user_profiles ADD CONSTRAINT ck_user_profiles_campus CHECK (campus = '主校区');
ALTER TABLE task_drafts ADD CONSTRAINT ck_task_drafts_campus CHECK (campus = '主校区');
ALTER TABLE tasks ADD CONSTRAINT ck_tasks_campus CHECK (campus = '主校区');
