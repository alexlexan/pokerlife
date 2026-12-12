-- GET /events?status=… pre-filters by startDate before computing each row's phase (routes/events.ts phaseWindowSql)
CREATE INDEX "Event_startDate_idx" ON "Event"("startDate");
