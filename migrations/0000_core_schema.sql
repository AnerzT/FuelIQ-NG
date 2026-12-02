CREATE TABLE IF NOT EXISTS "admin_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_user_id" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "community_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"confirmation" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "community_price_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"price_naira" numeric(12, 2) NOT NULL,
	"source_type" text NOT NULL,
	"validation_status" text NOT NULL,
	"changed_by" text NOT NULL,
	"changed_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "customer_activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "customer_trust_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"score" integer DEFAULT 50 NOT NULL,
	"accepted_reports" integer DEFAULT 0 NOT NULL,
	"confirmed_reports" integer DEFAULT 0 NOT NULL,
	"disputed_reports" integer DEFAULT 0 NOT NULL,
	"admin_decisions" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "customer_trust_scores_user_id_unique" UNIQUE("user_id")
);

CREATE TABLE IF NOT EXISTS "customer_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"channel" text NOT NULL,
	"purpose" text NOT NULL,
	"target" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "depot_prices" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"depot_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"price" double precision NOT NULL,
	"updated_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "depots" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"terminal_id" text NOT NULL,
	"owner" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);

CREATE TABLE IF NOT EXISTS "forecasts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"terminal_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"expected_min" double precision NOT NULL,
	"expected_max" double precision NOT NULL,
	"bias" text DEFAULT 'neutral' NOT NULL,
	"confidence" integer NOT NULL,
	"suggested_action" text NOT NULL,
	"depot_price" double precision,
	"refinery_influence_score" double precision,
	"import_parity_price" double precision,
	"demand_index" double precision,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "fuel_finder_alert_events" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" text NOT NULL,
	"station_id" text NOT NULL,
	"price_id" text NOT NULL,
	"user_id" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"read_at" timestamp
);

CREATE TABLE IF NOT EXISTS "fuel_finder_alerts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"product_type" text NOT NULL,
	"state" text NOT NULL,
	"condition" text NOT NULL,
	"threshold_naira" double precision NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"triggered_at" timestamp
);

CREATE TABLE IF NOT EXISTS "fuel_finder_prices" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" text NOT NULL,
	"product_type" text NOT NULL,
	"price_naira" double precision,
	"availability" text DEFAULT 'unknown' NOT NULL,
	"source" text NOT NULL,
	"verification_status" text DEFAULT 'manual' NOT NULL,
	"observed_at" timestamp NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "fuel_finder_reports" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" text NOT NULL,
	"user_id" text NOT NULL,
	"product_type" text NOT NULL,
	"availability" text NOT NULL,
	"price_naira" double precision,
	"comment" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	"reviewed_at" timestamp,
	"reviewed_by" text
);

CREATE TABLE IF NOT EXISTS "fuel_finder_stations" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_id" text,
	"name" text NOT NULL,
	"brand" text NOT NULL,
	"state" text NOT NULL,
	"city" text NOT NULL,
	"address" text,
	"latitude" double precision,
	"longitude" double precision,
	"phone" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "fuel_finder_stations_external_id_unique" UNIQUE("external_id")
);

CREATE TABLE IF NOT EXISTS "fuel_types" (
	"code" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"unit" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);

CREATE TABLE IF NOT EXISTS "fx_rates" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rate" double precision NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "hedge_recommendations" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"strategy_type" text NOT NULL,
	"reasoning" text NOT NULL,
	"risk_level" text DEFAULT 'medium' NOT NULL,
	"expected_margin_impact" double precision,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "inventory" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"terminal_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"volume_litres" double precision DEFAULT 0 NOT NULL,
	"average_cost" double precision DEFAULT 0 NOT NULL,
	"last_updated" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "location_price_averages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" text NOT NULL,
	"aggregation_key" text NOT NULL,
	"fuel_type" text NOT NULL,
	"source_type" text DEFAULT 'community' NOT NULL,
	"reporting_period" date NOT NULL,
	"average_price" numeric(12, 2) NOT NULL,
	"observation_count" integer NOT NULL,
	"independent_report_count" integer NOT NULL,
	"freshness_status" text NOT NULL,
	"calculated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "market_signals" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"terminal_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"vessel_activity" text NOT NULL,
	"truck_queue" text NOT NULL,
	"nnpc_supply" text NOT NULL,
	"fx_pressure" text NOT NULL,
	"policy_risk" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "price_disputes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"reporter_user_id" text NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution" text,
	"resolved_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);

CREATE TABLE IF NOT EXISTS "price_history" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"terminal_id" text NOT NULL,
	"product_type" text DEFAULT 'PMS' NOT NULL,
	"date" timestamp NOT NULL,
	"price" double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS "price_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_user_id" text NOT NULL,
	"station_id" uuid,
	"terminal_id" uuid,
	"location_key" text NOT NULL,
	"location_name" text NOT NULL,
	"brand" text NOT NULL,
	"category" text NOT NULL,
	"fuel_type" text NOT NULL,
	"price_naira" numeric(12, 2) NOT NULL,
	"unit" text NOT NULL,
	"state" text NOT NULL,
	"lga" text NOT NULL,
	"city" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"observed_at" timestamp NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	"last_confirmed_at" timestamp,
	"availability" text NOT NULL,
	"comments" text,
	"source_type" text DEFAULT 'community' NOT NULL,
	"validation_status" text DEFAULT 'eligible' NOT NULL,
	"moderation_status" text DEFAULT 'published' NOT NULL,
	"validation_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reporting_period" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"phone_verified" boolean DEFAULT false NOT NULL,
	"account_status" text DEFAULT 'pending_approval' NOT NULL,
	"notification_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"last_login_at" timestamp,
	CONSTRAINT "profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "profiles_customer_id_unique" UNIQUE("customer_id")
);

CREATE TABLE IF NOT EXISTS "refinery_updates" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"refinery_name" text NOT NULL,
	"production_capacity" double precision NOT NULL,
	"operational_status" text NOT NULL,
	"pms_output_estimate" double precision NOT NULL,
	"diesel_output_estimate" double precision NOT NULL,
	"jet_output_estimate" double precision NOT NULL,
	"update_source" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "registered_terminals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"brand" text NOT NULL,
	"business_category" text DEFAULT 'petroleum_depot' NOT NULL,
	"owner_user_id" text NOT NULL,
	"operator_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"business_email" text NOT NULL,
	"state" text NOT NULL,
	"lga" text NOT NULL,
	"city" text NOT NULL,
	"physical_address" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"products_sold" jsonb NOT NULL,
	"operating_status" text DEFAULT 'unknown' NOT NULL,
	"business_registration_details" text,
	"approval_status" text DEFAULT 'pending' NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	"approved_at" timestamp,
	"approved_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "regulation_updates" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"impact_level" text DEFAULT 'low' NOT NULL,
	"effective_date" timestamp NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "station_operators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"operator_role" text DEFAULT 'manager' NOT NULL,
	"approval_status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"approved_at" timestamp
);

CREATE TABLE IF NOT EXISTS "stations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"brand" text NOT NULL,
	"business_category" text DEFAULT 'retail_filling_station' NOT NULL,
	"owner_user_id" text NOT NULL,
	"operator_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"business_email" text NOT NULL,
	"state" text NOT NULL,
	"lga" text NOT NULL,
	"city" text NOT NULL,
	"physical_address" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"products_sold" jsonb NOT NULL,
	"operating_status" text DEFAULT 'unknown' NOT NULL,
	"business_registration_details" text,
	"approval_status" text DEFAULT 'pending' NOT NULL,
	"official_nnpc" boolean DEFAULT false NOT NULL,
	"official_source" text,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	"approved_at" timestamp,
	"approved_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "terminals" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"state" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"lga" text,
	"city" text,
	"physical_address" text,
	"latitude" double precision,
	"longitude" double precision,
	"owner_user_id" text,
	"operator_name" text,
	"contact_phone" text,
	"business_email" text,
	"products_sold" jsonb,
	"business_registration_details" text,
	"approval_status" text DEFAULT 'not_applicable' NOT NULL,
	"registration_submitted_at" timestamp,
	"approved_at" timestamp,
	"approved_by" text,
	CONSTRAINT "terminals_code_unique" UNIQUE("code")
);

CREATE TABLE IF NOT EXISTS "trader_signals" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"message" text NOT NULL,
	"sentiment_score" double precision,
	"impact_score" double precision,
	"terminal_id" text,
	"product_type" text DEFAULT 'PMS',
	"detected_terminal" text,
	"detected_product" text,
	"keywords" jsonb,
	"created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "transactions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inventory_id" text NOT NULL,
	"type" text NOT NULL,
	"volume" double precision NOT NULL,
	"price" double precision NOT NULL,
	"date" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "users" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password" text NOT NULL,
	"role" text DEFAULT 'marketer' NOT NULL,
	"phone" text,
	"whatsapp_phone" text,
	"notification_prefs" jsonb,
	"subscription_tier" text DEFAULT 'free' NOT NULL,
	"subscription_start_date" timestamp,
	"subscription_end_date" timestamp,
	"sms_alerts_used_this_week" integer DEFAULT 0 NOT NULL,
	"sms_week_reset_date" timestamp,
	"forecasts_used_today" integer DEFAULT 0 NOT NULL,
	"forecast_day_reset_date" timestamp,
	"assigned_terminal_id" text,
	"created_at" timestamp DEFAULT now(),
	"last_login_at" timestamp,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

DO $$ BEGIN ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_user_id_users_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "community_confirmations" ADD CONSTRAINT "community_confirmations_submission_id_price_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."price_submissions"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "community_confirmations" ADD CONSTRAINT "community_confirmations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "community_price_history" ADD CONSTRAINT "community_price_history_submission_id_price_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."price_submissions"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "community_price_history" ADD CONSTRAINT "community_price_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "customer_activity_logs" ADD CONSTRAINT "customer_activity_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "customer_trust_scores" ADD CONSTRAINT "customer_trust_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "customer_verifications" ADD CONSTRAINT "customer_verifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "depot_prices" ADD CONSTRAINT "depot_prices_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "depots" ADD CONSTRAINT "depots_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "forecasts" ADD CONSTRAINT "forecasts_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "fuel_finder_alert_events" ADD CONSTRAINT "fuel_finder_alert_events_alert_id_fuel_finder_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."fuel_finder_alerts"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "fuel_finder_alert_events" ADD CONSTRAINT "fuel_finder_alert_events_station_id_fuel_finder_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."fuel_finder_stations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "fuel_finder_alert_events" ADD CONSTRAINT "fuel_finder_alert_events_price_id_fuel_finder_prices_id_fk" FOREIGN KEY ("price_id") REFERENCES "public"."fuel_finder_prices"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "fuel_finder_prices" ADD CONSTRAINT "fuel_finder_prices_station_id_fuel_finder_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."fuel_finder_stations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "fuel_finder_reports" ADD CONSTRAINT "fuel_finder_reports_station_id_fuel_finder_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."fuel_finder_stations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "hedge_recommendations" ADD CONSTRAINT "hedge_recommendations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "inventory" ADD CONSTRAINT "inventory_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "inventory" ADD CONSTRAINT "inventory_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "location_price_averages" ADD CONSTRAINT "location_price_averages_fuel_type_fuel_types_code_fk" FOREIGN KEY ("fuel_type") REFERENCES "public"."fuel_types"("code") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "market_signals" ADD CONSTRAINT "market_signals_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_disputes" ADD CONSTRAINT "price_disputes_submission_id_price_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."price_submissions"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_disputes" ADD CONSTRAINT "price_disputes_reporter_user_id_users_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_history" ADD CONSTRAINT "price_history_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_submissions" ADD CONSTRAINT "price_submissions_customer_user_id_users_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_submissions" ADD CONSTRAINT "price_submissions_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_submissions" ADD CONSTRAINT "price_submissions_terminal_id_registered_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."registered_terminals"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "price_submissions" ADD CONSTRAINT "price_submissions_fuel_type_fuel_types_code_fk" FOREIGN KEY ("fuel_type") REFERENCES "public"."fuel_types"("code") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "registered_terminals" ADD CONSTRAINT "registered_terminals_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "station_operators" ADD CONSTRAINT "station_operators_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "station_operators" ADD CONSTRAINT "station_operators_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "stations" ADD CONSTRAINT "stations_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "trader_signals" ADD CONSTRAINT "trader_signals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "trader_signals" ADD CONSTRAINT "trader_signals_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "transactions" ADD CONSTRAINT "transactions_inventory_id_inventory_id_fk" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "admin_audit_logs_entity_created_idx" ON "admin_audit_logs" USING btree ("entity_type","entity_id","created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "community_confirmations_submission_user_unique" ON "community_confirmations" USING btree ("submission_id","user_id");
CREATE INDEX IF NOT EXISTS "community_price_history_submission_changed_idx" ON "community_price_history" USING btree ("submission_id","changed_at");
CREATE INDEX IF NOT EXISTS "customer_activity_logs_user_created_idx" ON "customer_activity_logs" USING btree ("user_id","created_at");
CREATE INDEX IF NOT EXISTS "customer_verifications_user_purpose_idx" ON "customer_verifications" USING btree ("user_id","purpose","created_at");
CREATE UNIQUE INDEX IF NOT EXISTS "location_price_averages_scope_key_period_unique" ON "location_price_averages" USING btree ("scope","aggregation_key","fuel_type","source_type","reporting_period");
CREATE INDEX IF NOT EXISTS "location_price_averages_scope_period_idx" ON "location_price_averages" USING btree ("scope","reporting_period","fuel_type");
CREATE INDEX IF NOT EXISTS "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");
CREATE INDEX IF NOT EXISTS "price_disputes_submission_status_idx" ON "price_disputes" USING btree ("submission_id","status");
CREATE INDEX IF NOT EXISTS "price_submissions_customer_period_idx" ON "price_submissions" USING btree ("customer_user_id","reporting_period");
CREATE INDEX IF NOT EXISTS "price_submissions_location_fuel_period_idx" ON "price_submissions" USING btree ("location_key","fuel_type","reporting_period");
CREATE INDEX IF NOT EXISTS "price_submissions_station_fuel_observed_idx" ON "price_submissions" USING btree ("station_id","fuel_type","observed_at");
CREATE INDEX IF NOT EXISTS "price_submissions_terminal_fuel_observed_idx" ON "price_submissions" USING btree ("terminal_id","fuel_type","observed_at");
CREATE INDEX IF NOT EXISTS "registered_terminals_owner_user_idx" ON "registered_terminals" USING btree ("owner_user_id","approval_status");
CREATE INDEX IF NOT EXISTS "registered_terminals_location_idx" ON "registered_terminals" USING btree ("state","lga","city");
CREATE UNIQUE INDEX IF NOT EXISTS "station_operators_station_user_unique" ON "station_operators" USING btree ("station_id","user_id");
CREATE INDEX IF NOT EXISTS "station_operators_user_idx" ON "station_operators" USING btree ("user_id","approval_status");
CREATE INDEX IF NOT EXISTS "stations_owner_user_idx" ON "stations" USING btree ("owner_user_id","approval_status");
CREATE INDEX IF NOT EXISTS "stations_location_idx" ON "stations" USING btree ("state","lga","city");