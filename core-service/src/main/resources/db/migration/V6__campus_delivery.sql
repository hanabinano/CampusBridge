-- 公开交接点随任务约定、草稿保存。接单人的设备位置不入库。
ALTER TABLE tasks
    ADD COLUMN location_pin VARCHAR(40) NULL,
    ADD COLUMN delivery_pin VARCHAR(40) NULL,
    ADD COLUMN delivery_stage VARCHAR(24) NULL,
    ADD COLUMN delivery_stage_at DATETIME NULL,
    ADD CONSTRAINT ck_tasks_delivery_stage CHECK (
        delivery_stage IS NULL OR delivery_stage IN ('TO_PICKUP', 'DELIVERING', 'ARRIVED')
    );

ALTER TABLE task_drafts
    ADD COLUMN location_pin VARCHAR(40) NULL,
    ADD COLUMN delivery_pin VARCHAR(40) NULL;
