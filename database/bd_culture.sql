--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9
-- Dumped by pg_dump version 16.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

DROP INDEX IF EXISTS public.videos_status_idx;
DROP INDEX IF EXISTS public.videos_kind_start_at_idx;
DROP INDEX IF EXISTS public.video_reservations_video_id_user_id_key;
DROP INDEX IF EXISTS public.video_reservations_user_id_idx;
DROP INDEX IF EXISTS public.video_callback_events_video_id_idx;
DROP INDEX IF EXISTS public.users_wecom_user_id_key;
DROP INDEX IF EXISTS public.users_username_key;
DROP INDEX IF EXISTS public.users_status_idx;
DROP INDEX IF EXISTS public.users_dept_id_idx;
DROP INDEX IF EXISTS public.user_points_user_id_key;
DROP INDEX IF EXISTS public.user_permissions_user_id_permission_key;
DROP INDEX IF EXISTS public.user_permissions_permission_idx;
DROP INDEX IF EXISTS public.sessions_user_id_idx;
DROP INDEX IF EXISTS public.sessions_family_id_idx;
DROP INDEX IF EXISTS public.search_queries_created_at_idx;
DROP INDEX IF EXISTS public.roles_code_key;
DROP INDEX IF EXISTS public.resources_owner_id_idx;
DROP INDEX IF EXISTS public.resources_kind_status_created_at_idx;
DROP INDEX IF EXISTS public.resource_requests_resource_id_requester_id_key;
DROP INDEX IF EXISTS public.resource_requests_requester_id_idx;
DROP INDEX IF EXISTS public.reactions_target_type_target_id_user_id_kind_key;
DROP INDEX IF EXISTS public.reactions_target_type_target_id_idx;
DROP INDEX IF EXISTS public.questions_status_created_at_idx;
DROP INDEX IF EXISTS public.questions_solved_created_at_idx;
DROP INDEX IF EXISTS public.polls_status_end_at_idx;
DROP INDEX IF EXISTS public.poll_votes_poll_id_user_id_option_id_key;
DROP INDEX IF EXISTS public.poll_votes_poll_id_user_id_idx;
DROP INDEX IF EXISTS public.poll_options_poll_id_sort_idx;
DROP INDEX IF EXISTS public.points_rules_event_type_key;
DROP INDEX IF EXISTS public.points_ledger_user_id_created_at_idx;
DROP INDEX IF EXISTS public.points_ledger_event_type_created_at_idx;
DROP INDEX IF EXISTS public.points_ledger_event_id_key;
DROP INDEX IF EXISTS public.points_daily_counters_user_id_date_event_type_key;
DROP INDEX IF EXISTS public.points_adjustments_status_created_at_idx;
DROP INDEX IF EXISTS public.photos_album_id_sort_idx;
DROP INDEX IF EXISTS public.outbox_status_next_retry_at_idx;
DROP INDEX IF EXISTS public.notifications_user_id_read_at_created_at_idx;
DROP INDEX IF EXISTS public.notifications_dedupe_key_key;
DROP INDEX IF EXISTS public.notification_preferences_user_id_type_key;
DROP INDEX IF EXISTS public.news_status_published_at_idx;
DROP INDEX IF EXISTS public.news_share_links_token_key;
DROP INDEX IF EXISTS public.news_share_links_news_id_idx;
DROP INDEX IF EXISTS public.news_pinned_published_at_idx;
DROP INDEX IF EXISTS public.news_category_published_at_idx;
DROP INDEX IF EXISTS public.media_assets_owner_id_idx;
DROP INDEX IF EXISTS public.media_assets_key_key;
DROP INDEX IF EXISTS public.kbar_posts_kbar_id_created_at_idx;
DROP INDEX IF EXISTS public.kbar_members_user_id_idx;
DROP INDEX IF EXISTS public.kbar_members_kbar_id_user_id_key;
DROP INDEX IF EXISTS public.honor_votes_period_id_voter_id_key;
DROP INDEX IF EXISTS public.honor_votes_period_id_candidate_user_id_idx;
DROP INDEX IF EXISTS public.honor_results_period_id_idx;
DROP INDEX IF EXISTS public.honor_periods_code_key;
DROP INDEX IF EXISTS public.honor_candidates_period_id_user_id_key;
DROP INDEX IF EXISTS public.game_attempts_user_id_submitted_at_idx;
DROP INDEX IF EXISTS public.forum_posts_status_published_at_idx;
DROP INDEX IF EXISTS public.forum_posts_board_published_at_idx;
DROP INDEX IF EXISTS public.forum_posts_author_id_idx;
DROP INDEX IF EXISTS public.festivals_status_date_idx;
DROP INDEX IF EXISTS public.festival_claims_festival_id_user_id_key;
DROP INDEX IF EXISTS public.festival_blessings_user_id_idx;
DROP INDEX IF EXISTS public.festival_blessings_festival_id_created_at_idx;
DROP INDEX IF EXISTS public.docs_visibility_updated_at_idx;
DROP INDEX IF EXISTS public.docs_category_status_idx;
DROP INDEX IF EXISTS public.doc_versions_doc_id_version_key;
DROP INDEX IF EXISTS public.doc_feedback_doc_id_user_id_key;
DROP INDEX IF EXISTS public."departments_wecomDeptId_key";
DROP INDEX IF EXISTS public."departments_parentId_idx";
DROP INDEX IF EXISTS public.content_reviews_target_type_target_id_key;
DROP INDEX IF EXISTS public.content_reviews_status_created_at_idx;
DROP INDEX IF EXISTS public.comments_post_id_created_at_idx;
DROP INDEX IF EXISTS public.coffee_gifts_event_id_from_user_id_key;
DROP INDEX IF EXISTS public.club_members_user_id_idx;
DROP INDEX IF EXISTS public.club_members_club_id_user_id_key;
DROP INDEX IF EXISTS public.ceo_replies_message_id_key;
DROP INDEX IF EXISTS public.ceo_messages_status_created_at_idx;
DROP INDEX IF EXISTS public.care_claims_user_id_package_id_date_key;
DROP INDEX IF EXISTS public.cards_to_user_id_created_at_idx;
DROP INDEX IF EXISTS public.cards_status_idx;
DROP INDEX IF EXISTS public.cards_from_user_id_created_at_idx;
DROP INDEX IF EXISTS public.cards_code_key;
DROP INDEX IF EXISTS public.card_themes_code_key;
DROP INDEX IF EXISTS public.card_redemptions_card_id_key;
DROP INDEX IF EXISTS public.audit_logs_target_type_target_id_idx;
DROP INDEX IF EXISTS public.audit_logs_created_at_idx;
DROP INDEX IF EXISTS public.audit_logs_actor_id_created_at_idx;
DROP INDEX IF EXISTS public.attachments_owner_type_owner_id_idx;
DROP INDEX IF EXISTS public.app_grants_app_id_idx;
DROP INDEX IF EXISTS public.answers_question_id_created_at_idx;
DROP INDEX IF EXISTS public.answers_author_id_idx;
DROP INDEX IF EXISTS public.answer_votes_answer_id_user_id_key;
DROP INDEX IF EXISTS public.anniversary_wishes_event_id_created_at_idx;
DROP INDEX IF EXISTS public.anniversary_events_user_id_date_key;
DROP INDEX IF EXISTS public.anniversary_events_date_idx;
DROP INDEX IF EXISTS public.albums_visibility_created_at_idx;
DROP INDEX IF EXISTS public.albums_owner_id_idx;
DROP INDEX IF EXISTS public.ai_messages_conversation_id_created_at_idx;
DROP INDEX IF EXISTS public.ai_feedback_message_id_user_id_key;
DROP INDEX IF EXISTS public.ai_conversations_user_id_updated_at_idx;
DROP INDEX IF EXISTS public.ai_citations_message_id_idx;
DROP INDEX IF EXISTS public.ai_chunks_source_type_source_id_idx;
DROP INDEX IF EXISTS public.admin_settings_key_key;
DROP INDEX IF EXISTS public.admin_setting_versions_key_version_key;
DROP INDEX IF EXISTS public.activity_signups_activity_id_user_id_key;
DROP INDEX IF EXISTS public.activity_signups_activity_id_status_signup_at_idx;
DROP INDEX IF EXISTS public.activity_checkins_activity_id_user_id_key;
DROP INDEX IF EXISTS public.activities_status_start_at_idx;
DROP INDEX IF EXISTS public.activities_club_id_start_at_idx;
ALTER TABLE IF EXISTS ONLY public.videos DROP CONSTRAINT IF EXISTS videos_pkey;
ALTER TABLE IF EXISTS ONLY public.video_reservations DROP CONSTRAINT IF EXISTS video_reservations_pkey;
ALTER TABLE IF EXISTS ONLY public.video_callback_events DROP CONSTRAINT IF EXISTS video_callback_events_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.user_points DROP CONSTRAINT IF EXISTS user_points_pkey;
ALTER TABLE IF EXISTS ONLY public.user_permissions DROP CONSTRAINT IF EXISTS user_permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.sessions DROP CONSTRAINT IF EXISTS sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.search_queries DROP CONSTRAINT IF EXISTS search_queries_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.resources DROP CONSTRAINT IF EXISTS resources_pkey;
ALTER TABLE IF EXISTS ONLY public.resource_requests DROP CONSTRAINT IF EXISTS resource_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.reactions DROP CONSTRAINT IF EXISTS reactions_pkey;
ALTER TABLE IF EXISTS ONLY public.questions DROP CONSTRAINT IF EXISTS questions_pkey;
ALTER TABLE IF EXISTS ONLY public.polls DROP CONSTRAINT IF EXISTS polls_pkey;
ALTER TABLE IF EXISTS ONLY public.poll_votes DROP CONSTRAINT IF EXISTS poll_votes_pkey;
ALTER TABLE IF EXISTS ONLY public.poll_options DROP CONSTRAINT IF EXISTS poll_options_pkey;
ALTER TABLE IF EXISTS ONLY public.points_rules DROP CONSTRAINT IF EXISTS points_rules_pkey;
ALTER TABLE IF EXISTS ONLY public.points_ledger DROP CONSTRAINT IF EXISTS points_ledger_pkey;
ALTER TABLE IF EXISTS ONLY public.points_daily_counters DROP CONSTRAINT IF EXISTS points_daily_counters_pkey;
ALTER TABLE IF EXISTS ONLY public.points_adjustments DROP CONSTRAINT IF EXISTS points_adjustments_pkey;
ALTER TABLE IF EXISTS ONLY public.photos DROP CONSTRAINT IF EXISTS photos_pkey;
ALTER TABLE IF EXISTS ONLY public.outbox DROP CONSTRAINT IF EXISTS outbox_pkey;
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS notifications_pkey;
ALTER TABLE IF EXISTS ONLY public.notification_preferences DROP CONSTRAINT IF EXISTS notification_preferences_pkey;
ALTER TABLE IF EXISTS ONLY public.news_share_links DROP CONSTRAINT IF EXISTS news_share_links_pkey;
ALTER TABLE IF EXISTS ONLY public.news DROP CONSTRAINT IF EXISTS news_pkey;
ALTER TABLE IF EXISTS ONLY public.media_assets DROP CONSTRAINT IF EXISTS media_assets_pkey;
ALTER TABLE IF EXISTS ONLY public.kbars DROP CONSTRAINT IF EXISTS kbars_pkey;
ALTER TABLE IF EXISTS ONLY public.kbar_posts DROP CONSTRAINT IF EXISTS kbar_posts_pkey;
ALTER TABLE IF EXISTS ONLY public.kbar_members DROP CONSTRAINT IF EXISTS kbar_members_pkey;
ALTER TABLE IF EXISTS ONLY public.honor_votes DROP CONSTRAINT IF EXISTS honor_votes_pkey;
ALTER TABLE IF EXISTS ONLY public.honor_results DROP CONSTRAINT IF EXISTS honor_results_pkey;
ALTER TABLE IF EXISTS ONLY public.honor_periods DROP CONSTRAINT IF EXISTS honor_periods_pkey;
ALTER TABLE IF EXISTS ONLY public.honor_candidates DROP CONSTRAINT IF EXISTS honor_candidates_pkey;
ALTER TABLE IF EXISTS ONLY public.game_questions DROP CONSTRAINT IF EXISTS game_questions_pkey;
ALTER TABLE IF EXISTS ONLY public.game_attempts DROP CONSTRAINT IF EXISTS game_attempts_pkey;
ALTER TABLE IF EXISTS ONLY public.forum_posts DROP CONSTRAINT IF EXISTS forum_posts_pkey;
ALTER TABLE IF EXISTS ONLY public.festivals DROP CONSTRAINT IF EXISTS festivals_pkey;
ALTER TABLE IF EXISTS ONLY public.festival_claims DROP CONSTRAINT IF EXISTS festival_claims_pkey;
ALTER TABLE IF EXISTS ONLY public.festival_blessings DROP CONSTRAINT IF EXISTS festival_blessings_pkey;
ALTER TABLE IF EXISTS ONLY public.docs DROP CONSTRAINT IF EXISTS docs_pkey;
ALTER TABLE IF EXISTS ONLY public.doc_versions DROP CONSTRAINT IF EXISTS doc_versions_pkey;
ALTER TABLE IF EXISTS ONLY public.doc_feedback DROP CONSTRAINT IF EXISTS doc_feedback_pkey;
ALTER TABLE IF EXISTS ONLY public.directory_sync_runs DROP CONSTRAINT IF EXISTS directory_sync_runs_pkey;
ALTER TABLE IF EXISTS ONLY public.departments DROP CONSTRAINT IF EXISTS departments_pkey;
ALTER TABLE IF EXISTS ONLY public.content_reviews DROP CONSTRAINT IF EXISTS content_reviews_pkey;
ALTER TABLE IF EXISTS ONLY public.comments DROP CONSTRAINT IF EXISTS comments_pkey;
ALTER TABLE IF EXISTS ONLY public.coffee_gifts DROP CONSTRAINT IF EXISTS coffee_gifts_pkey;
ALTER TABLE IF EXISTS ONLY public.clubs DROP CONSTRAINT IF EXISTS clubs_pkey;
ALTER TABLE IF EXISTS ONLY public.club_members DROP CONSTRAINT IF EXISTS club_members_pkey;
ALTER TABLE IF EXISTS ONLY public.ceo_replies DROP CONSTRAINT IF EXISTS ceo_replies_pkey;
ALTER TABLE IF EXISTS ONLY public.ceo_messages DROP CONSTRAINT IF EXISTS ceo_messages_pkey;
ALTER TABLE IF EXISTS ONLY public.care_packages DROP CONSTRAINT IF EXISTS care_packages_pkey;
ALTER TABLE IF EXISTS ONLY public.care_claims DROP CONSTRAINT IF EXISTS care_claims_pkey;
ALTER TABLE IF EXISTS ONLY public.cards DROP CONSTRAINT IF EXISTS cards_pkey;
ALTER TABLE IF EXISTS ONLY public.card_themes DROP CONSTRAINT IF EXISTS card_themes_pkey;
ALTER TABLE IF EXISTS ONLY public.card_redemptions DROP CONSTRAINT IF EXISTS card_redemptions_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.attachments DROP CONSTRAINT IF EXISTS attachments_pkey;
ALTER TABLE IF EXISTS ONLY public.apps DROP CONSTRAINT IF EXISTS apps_pkey;
ALTER TABLE IF EXISTS ONLY public.app_grants DROP CONSTRAINT IF EXISTS app_grants_pkey;
ALTER TABLE IF EXISTS ONLY public.answers DROP CONSTRAINT IF EXISTS answers_pkey;
ALTER TABLE IF EXISTS ONLY public.answer_votes DROP CONSTRAINT IF EXISTS answer_votes_pkey;
ALTER TABLE IF EXISTS ONLY public.anniversary_wishes DROP CONSTRAINT IF EXISTS anniversary_wishes_pkey;
ALTER TABLE IF EXISTS ONLY public.anniversary_events DROP CONSTRAINT IF EXISTS anniversary_events_pkey;
ALTER TABLE IF EXISTS ONLY public.albums DROP CONSTRAINT IF EXISTS albums_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_messages DROP CONSTRAINT IF EXISTS ai_messages_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_feedback DROP CONSTRAINT IF EXISTS ai_feedback_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_eval_runs DROP CONSTRAINT IF EXISTS ai_eval_runs_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_eval_cases DROP CONSTRAINT IF EXISTS ai_eval_cases_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_conversations DROP CONSTRAINT IF EXISTS ai_conversations_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_citations DROP CONSTRAINT IF EXISTS ai_citations_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_chunks DROP CONSTRAINT IF EXISTS ai_chunks_pkey;
ALTER TABLE IF EXISTS ONLY public.admin_settings DROP CONSTRAINT IF EXISTS admin_settings_pkey;
ALTER TABLE IF EXISTS ONLY public.admin_setting_versions DROP CONSTRAINT IF EXISTS admin_setting_versions_pkey;
ALTER TABLE IF EXISTS ONLY public.admin_setting_approvals DROP CONSTRAINT IF EXISTS admin_setting_approvals_pkey;
ALTER TABLE IF EXISTS ONLY public.activity_signups DROP CONSTRAINT IF EXISTS activity_signups_pkey;
ALTER TABLE IF EXISTS ONLY public.activity_checkins DROP CONSTRAINT IF EXISTS activity_checkins_pkey;
ALTER TABLE IF EXISTS ONLY public.activities DROP CONSTRAINT IF EXISTS activities_pkey;
ALTER TABLE IF EXISTS ONLY public._prisma_migrations DROP CONSTRAINT IF EXISTS _prisma_migrations_pkey;
DROP TABLE IF EXISTS public.videos;
DROP TABLE IF EXISTS public.video_reservations;
DROP TABLE IF EXISTS public.video_callback_events;
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.user_points;
DROP TABLE IF EXISTS public.user_permissions;
DROP TABLE IF EXISTS public.sessions;
DROP TABLE IF EXISTS public.search_queries;
DROP TABLE IF EXISTS public.roles;
DROP TABLE IF EXISTS public.resources;
DROP TABLE IF EXISTS public.resource_requests;
DROP TABLE IF EXISTS public.reactions;
DROP TABLE IF EXISTS public.questions;
DROP TABLE IF EXISTS public.polls;
DROP TABLE IF EXISTS public.poll_votes;
DROP TABLE IF EXISTS public.poll_options;
DROP TABLE IF EXISTS public.points_rules;
DROP TABLE IF EXISTS public.points_ledger;
DROP TABLE IF EXISTS public.points_daily_counters;
DROP TABLE IF EXISTS public.points_adjustments;
DROP TABLE IF EXISTS public.photos;
DROP TABLE IF EXISTS public.outbox;
DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.notification_preferences;
DROP TABLE IF EXISTS public.news_share_links;
DROP TABLE IF EXISTS public.news;
DROP TABLE IF EXISTS public.media_assets;
DROP TABLE IF EXISTS public.kbars;
DROP TABLE IF EXISTS public.kbar_posts;
DROP TABLE IF EXISTS public.kbar_members;
DROP TABLE IF EXISTS public.honor_votes;
DROP TABLE IF EXISTS public.honor_results;
DROP TABLE IF EXISTS public.honor_periods;
DROP TABLE IF EXISTS public.honor_candidates;
DROP TABLE IF EXISTS public.game_questions;
DROP TABLE IF EXISTS public.game_attempts;
DROP TABLE IF EXISTS public.forum_posts;
DROP TABLE IF EXISTS public.festivals;
DROP TABLE IF EXISTS public.festival_claims;
DROP TABLE IF EXISTS public.festival_blessings;
DROP TABLE IF EXISTS public.docs;
DROP TABLE IF EXISTS public.doc_versions;
DROP TABLE IF EXISTS public.doc_feedback;
DROP TABLE IF EXISTS public.directory_sync_runs;
DROP TABLE IF EXISTS public.departments;
DROP TABLE IF EXISTS public.content_reviews;
DROP TABLE IF EXISTS public.comments;
DROP TABLE IF EXISTS public.coffee_gifts;
DROP TABLE IF EXISTS public.clubs;
DROP TABLE IF EXISTS public.club_members;
DROP TABLE IF EXISTS public.ceo_replies;
DROP TABLE IF EXISTS public.ceo_messages;
DROP TABLE IF EXISTS public.care_packages;
DROP TABLE IF EXISTS public.care_claims;
DROP TABLE IF EXISTS public.cards;
DROP TABLE IF EXISTS public.card_themes;
DROP TABLE IF EXISTS public.card_redemptions;
DROP TABLE IF EXISTS public.audit_logs;
DROP TABLE IF EXISTS public.attachments;
DROP TABLE IF EXISTS public.apps;
DROP TABLE IF EXISTS public.app_grants;
DROP TABLE IF EXISTS public.answers;
DROP TABLE IF EXISTS public.answer_votes;
DROP TABLE IF EXISTS public.anniversary_wishes;
DROP TABLE IF EXISTS public.anniversary_events;
DROP TABLE IF EXISTS public.albums;
DROP TABLE IF EXISTS public.ai_messages;
DROP TABLE IF EXISTS public.ai_feedback;
DROP TABLE IF EXISTS public.ai_eval_runs;
DROP TABLE IF EXISTS public.ai_eval_cases;
DROP TABLE IF EXISTS public.ai_conversations;
DROP TABLE IF EXISTS public.ai_citations;
DROP TABLE IF EXISTS public.ai_chunks;
DROP TABLE IF EXISTS public.admin_settings;
DROP TABLE IF EXISTS public.admin_setting_versions;
DROP TABLE IF EXISTS public.admin_setting_approvals;
DROP TABLE IF EXISTS public.activity_signups;
DROP TABLE IF EXISTS public.activity_checkins;
DROP TABLE IF EXISTS public.activities;
DROP TABLE IF EXISTS public._prisma_migrations;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO bd;

--
-- Name: activities; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.activities (
    id text NOT NULL,
    club_id text NOT NULL,
    title text NOT NULL,
    description text,
    start_at timestamp(3) without time zone NOT NULL,
    end_at timestamp(3) without time zone,
    place text,
    quota integer NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    created_by text NOT NULL,
    published_at timestamp(3) without time zone,
    rsvp_deadline_at timestamp(3) without time zone,
    rsvp_closed_at timestamp(3) without time zone,
    waitlist_enabled boolean DEFAULT true NOT NULL,
    joined_count integer DEFAULT 0 NOT NULL,
    waitlist_count integer DEFAULT 0 NOT NULL,
    cancelled_reason text,
    cancelled_at timestamp(3) without time zone,
    cancelled_by text,
    archived_at timestamp(3) without time zone,
    updated_by text,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.activities OWNER TO bd;

--
-- Name: activity_checkins; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.activity_checkins (
    id text NOT NULL,
    activity_id text NOT NULL,
    user_id text NOT NULL,
    checked_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    operator_id text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.activity_checkins OWNER TO bd;

--
-- Name: activity_signups; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.activity_signups (
    id text NOT NULL,
    activity_id text NOT NULL,
    user_id text NOT NULL,
    status text DEFAULT 'joined'::text NOT NULL,
    signup_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cancelled_at timestamp(3) without time zone,
    cancelled_reason text,
    promoted_at timestamp(3) without time zone,
    promotion_count integer DEFAULT 0 NOT NULL,
    source text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.activity_signups OWNER TO bd;

--
-- Name: admin_setting_approvals; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.admin_setting_approvals (
    id text NOT NULL,
    key text NOT NULL,
    version integer NOT NULL,
    requested_by text NOT NULL,
    approved_by text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.admin_setting_approvals OWNER TO bd;

--
-- Name: admin_setting_versions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.admin_setting_versions (
    id text NOT NULL,
    key text NOT NULL,
    version integer NOT NULL,
    value jsonb NOT NULL,
    created_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.admin_setting_versions OWNER TO bd;

--
-- Name: admin_settings; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.admin_settings (
    id text NOT NULL,
    key text NOT NULL,
    value jsonb NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.admin_settings OWNER TO bd;

--
-- Name: ai_chunks; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_chunks (
    id text NOT NULL,
    source_type text NOT NULL,
    source_id text NOT NULL,
    title text NOT NULL,
    section text,
    content text NOT NULL,
    embedding jsonb,
    visibility text DEFAULT 'all'::text NOT NULL,
    department_ids text[] DEFAULT ARRAY[]::text[],
    updated_at timestamp(3) without time zone NOT NULL,
    invalidated_at timestamp(3) without time zone
);


ALTER TABLE public.ai_chunks OWNER TO bd;

--
-- Name: ai_citations; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_citations (
    id text NOT NULL,
    message_id text NOT NULL,
    source_type text NOT NULL,
    source_id text NOT NULL,
    title text NOT NULL,
    section text,
    url text,
    score double precision
);


ALTER TABLE public.ai_citations OWNER TO bd;

--
-- Name: ai_conversations; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_conversations (
    id text NOT NULL,
    user_id text NOT NULL,
    title text NOT NULL,
    message_count integer DEFAULT 0 NOT NULL,
    last_message_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.ai_conversations OWNER TO bd;

--
-- Name: ai_eval_cases; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_eval_cases (
    id text NOT NULL,
    question text NOT NULL,
    expected text,
    tags text[] DEFAULT ARRAY[]::text[],
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ai_eval_cases OWNER TO bd;

--
-- Name: ai_eval_runs; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_eval_runs (
    id text NOT NULL,
    case_id text NOT NULL,
    result text NOT NULL,
    latency_ms integer,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ai_eval_runs OWNER TO bd;

--
-- Name: ai_feedback; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_feedback (
    id text NOT NULL,
    message_id text NOT NULL,
    user_id text NOT NULL,
    helpful boolean NOT NULL,
    reason text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ai_feedback OWNER TO bd;

--
-- Name: ai_messages; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ai_messages (
    id text NOT NULL,
    conversation_id text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    status text DEFAULT 'completed'::text NOT NULL,
    citations jsonb,
    tokens integer,
    latency_ms integer,
    feedback text,
    model text,
    request_id text,
    error_code text,
    finish_reason text,
    partial boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ai_messages OWNER TO bd;

--
-- Name: albums; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.albums (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    cover_key text,
    cover_photo_id text,
    date timestamp(3) without time zone,
    visibility text DEFAULT 'all'::text NOT NULL,
    department_ids text[] DEFAULT ARRAY[]::text[],
    owner_id text NOT NULL,
    photo_count integer DEFAULT 0 NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.albums OWNER TO bd;

--
-- Name: anniversary_events; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.anniversary_events (
    id text NOT NULL,
    user_id text NOT NULL,
    year integer NOT NULL,
    date timestamp(3) without time zone NOT NULL,
    quote text,
    status text DEFAULT 'active'::text NOT NULL,
    popup_seen_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.anniversary_events OWNER TO bd;

--
-- Name: anniversary_wishes; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.anniversary_wishes (
    id text NOT NULL,
    event_id text NOT NULL,
    user_id text NOT NULL,
    text text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.anniversary_wishes OWNER TO bd;

--
-- Name: answer_votes; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.answer_votes (
    id text NOT NULL,
    answer_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.answer_votes OWNER TO bd;

--
-- Name: answers; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.answers (
    id text NOT NULL,
    question_id text NOT NULL,
    author_id text NOT NULL,
    body text NOT NULL,
    vote_count integer DEFAULT 0 NOT NULL,
    accepted boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.answers OWNER TO bd;

--
-- Name: app_grants; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.app_grants (
    id text NOT NULL,
    app_id text NOT NULL,
    scope_type text NOT NULL,
    scope_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.app_grants OWNER TO bd;

--
-- Name: apps; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.apps (
    id text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    description text,
    status text DEFAULT 'available'::text NOT NULL,
    url text,
    mount_type text,
    permissions jsonb,
    sort integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.apps OWNER TO bd;

--
-- Name: attachments; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.attachments (
    id text NOT NULL,
    owner_type text NOT NULL,
    owner_id text NOT NULL,
    media_id text NOT NULL,
    name text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.attachments OWNER TO bd;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.audit_logs (
    id text NOT NULL,
    actor_id text,
    action text NOT NULL,
    target_type text,
    target_id text,
    before jsonb,
    after jsonb,
    ip text,
    ua text,
    request_id text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.audit_logs OWNER TO bd;

--
-- Name: card_redemptions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.card_redemptions (
    id text NOT NULL,
    card_id text NOT NULL,
    operator_id text NOT NULL,
    place text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.card_redemptions OWNER TO bd;

--
-- Name: card_themes; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.card_themes (
    id text NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    color text NOT NULL,
    deep text NOT NULL,
    front_key text,
    slogan text,
    en text,
    active boolean DEFAULT true NOT NULL,
    sort integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.card_themes OWNER TO bd;

--
-- Name: cards; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.cards (
    id text NOT NULL,
    theme_id text NOT NULL,
    from_user_id text NOT NULL,
    to_user_id text NOT NULL,
    tag text,
    message text NOT NULL,
    code text NOT NULL,
    status text DEFAULT 'issued'::text NOT NULL,
    expires_at timestamp(3) without time zone,
    redeemed_at timestamp(3) without time zone,
    redeemed_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.cards OWNER TO bd;

--
-- Name: care_claims; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.care_claims (
    id text NOT NULL,
    user_id text NOT NULL,
    package_id text NOT NULL,
    date text NOT NULL,
    claimed_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    attendance_ref text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.care_claims OWNER TO bd;

--
-- Name: care_packages; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.care_packages (
    id text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    value text,
    time_window text,
    icon text,
    description text,
    active boolean DEFAULT true NOT NULL,
    sort integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.care_packages OWNER TO bd;

--
-- Name: ceo_messages; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ceo_messages (
    id text NOT NULL,
    author_id text NOT NULL,
    dept text,
    body text NOT NULL,
    like_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    replied_at timestamp(3) without time zone,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.ceo_messages OWNER TO bd;

--
-- Name: ceo_replies; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.ceo_replies (
    id text NOT NULL,
    message_id text NOT NULL,
    author_id text NOT NULL,
    body text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.ceo_replies OWNER TO bd;

--
-- Name: club_members; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.club_members (
    id text NOT NULL,
    club_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.club_members OWNER TO bd;

--
-- Name: clubs; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.clubs (
    id text NOT NULL,
    name text NOT NULL,
    icon text,
    description text,
    member_count integer DEFAULT 0 NOT NULL,
    owner_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.clubs OWNER TO bd;

--
-- Name: coffee_gifts; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.coffee_gifts (
    id text NOT NULL,
    event_id text NOT NULL,
    from_user_id text NOT NULL,
    to_user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.coffee_gifts OWNER TO bd;

--
-- Name: comments; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.comments (
    id text NOT NULL,
    post_id text NOT NULL,
    author_id text NOT NULL,
    body text NOT NULL,
    parent_id text,
    deleted_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.comments OWNER TO bd;

--
-- Name: content_reviews; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.content_reviews (
    id text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    submitted_by text,
    reviewer_id text,
    reason text,
    reviewed_at timestamp(3) without time zone,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.content_reviews OWNER TO bd;

--
-- Name: departments; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.departments (
    id text NOT NULL,
    name text NOT NULL,
    "parentId" text,
    path text,
    sort integer DEFAULT 0 NOT NULL,
    "wecomDeptId" text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.departments OWNER TO bd;

--
-- Name: directory_sync_runs; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.directory_sync_runs (
    id text NOT NULL,
    kind text NOT NULL,
    status text NOT NULL,
    stats jsonb,
    started_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    finished_at timestamp(3) without time zone,
    error text
);


ALTER TABLE public.directory_sync_runs OWNER TO bd;

--
-- Name: doc_feedback; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.doc_feedback (
    id text NOT NULL,
    doc_id text NOT NULL,
    user_id text NOT NULL,
    helpful boolean NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.doc_feedback OWNER TO bd;

--
-- Name: doc_versions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.doc_versions (
    id text NOT NULL,
    doc_id text NOT NULL,
    version integer NOT NULL,
    title text NOT NULL,
    body jsonb NOT NULL,
    created_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.doc_versions OWNER TO bd;

--
-- Name: docs; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.docs (
    id text NOT NULL,
    title text NOT NULL,
    category text NOT NULL,
    summary text,
    body jsonb NOT NULL,
    author_id text NOT NULL,
    visibility text DEFAULT 'all'::text NOT NULL,
    department_ids text[] DEFAULT ARRAY[]::text[],
    version integer DEFAULT 1 NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    published_at timestamp(3) without time zone,
    updated_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.docs OWNER TO bd;

--
-- Name: festival_blessings; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.festival_blessings (
    id text NOT NULL,
    festival_id text NOT NULL,
    user_id text NOT NULL,
    text text NOT NULL,
    status text DEFAULT 'published'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.festival_blessings OWNER TO bd;

--
-- Name: festival_claims; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.festival_claims (
    id text NOT NULL,
    festival_id text NOT NULL,
    user_id text NOT NULL,
    claimed_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.festival_claims OWNER TO bd;

--
-- Name: festivals; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.festivals (
    id text NOT NULL,
    name text NOT NULL,
    icon text,
    date timestamp(3) without time zone,
    description text,
    gift text,
    status text DEFAULT 'draft'::text NOT NULL,
    blessing_read_only boolean DEFAULT false NOT NULL,
    past jsonb,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.festivals OWNER TO bd;

--
-- Name: forum_posts; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.forum_posts (
    id text NOT NULL,
    board text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    author_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reject_reason text,
    like_count integer DEFAULT 0 NOT NULL,
    comment_count integer DEFAULT 0 NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[],
    pinned boolean DEFAULT false NOT NULL,
    reviewed_at timestamp(3) without time zone,
    reviewer_id text,
    published_at timestamp(3) without time zone,
    edited_at timestamp(3) without time zone,
    deleted_by text,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.forum_posts OWNER TO bd;

--
-- Name: game_attempts; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.game_attempts (
    id text NOT NULL,
    user_id text NOT NULL,
    status text DEFAULT 'in_progress'::text NOT NULL,
    score integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    answers jsonb,
    best_before integer,
    best_after integer,
    started_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    submitted_at timestamp(3) without time zone
);


ALTER TABLE public.game_attempts OWNER TO bd;

--
-- Name: game_questions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.game_questions (
    id text NOT NULL,
    stem text NOT NULL,
    options jsonb NOT NULL,
    answer_index integer NOT NULL,
    explanation text,
    status text DEFAULT 'published'::text NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.game_questions OWNER TO bd;

--
-- Name: honor_candidates; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.honor_candidates (
    id text NOT NULL,
    period_id text NOT NULL,
    user_id text NOT NULL,
    reason text,
    base_votes integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    vote_count integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.honor_candidates OWNER TO bd;

--
-- Name: honor_periods; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.honor_periods (
    id text NOT NULL,
    code text NOT NULL,
    label text NOT NULL,
    title text NOT NULL,
    deadline timestamp(3) without time zone,
    status text DEFAULT 'draft'::text NOT NULL,
    rules jsonb,
    published_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.honor_periods OWNER TO bd;

--
-- Name: honor_results; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.honor_results (
    id text NOT NULL,
    period_id text NOT NULL,
    award text NOT NULL,
    user_id text NOT NULL,
    quote text,
    story text,
    tags text[] DEFAULT ARRAY[]::text[],
    featured boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.honor_results OWNER TO bd;

--
-- Name: honor_votes; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.honor_votes (
    id text NOT NULL,
    period_id text NOT NULL,
    candidate_user_id text NOT NULL,
    voter_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.honor_votes OWNER TO bd;

--
-- Name: kbar_members; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.kbar_members (
    id text NOT NULL,
    kbar_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.kbar_members OWNER TO bd;

--
-- Name: kbar_posts; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.kbar_posts (
    id text NOT NULL,
    kbar_id text NOT NULL,
    author_id text NOT NULL,
    body text NOT NULL,
    like_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'published'::text NOT NULL,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.kbar_posts OWNER TO bd;

--
-- Name: kbars; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.kbars (
    id text NOT NULL,
    name text NOT NULL,
    icon text,
    description text,
    owner_id text NOT NULL,
    member_count integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.kbars OWNER TO bd;

--
-- Name: media_assets; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.media_assets (
    id text NOT NULL,
    owner_id text,
    key text NOT NULL,
    mime text NOT NULL,
    size integer NOT NULL,
    width integer,
    height integer,
    status text DEFAULT 'ready'::text NOT NULL,
    variants jsonb,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.media_assets OWNER TO bd;

--
-- Name: news; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.news (
    id text NOT NULL,
    category text NOT NULL,
    title text NOT NULL,
    summary text,
    body jsonb NOT NULL,
    cover_key text,
    author_id text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    pinned boolean DEFAULT false NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    source text,
    schedule_at timestamp(3) without time zone,
    published_at timestamp(3) without time zone,
    archived_at timestamp(3) without time zone,
    view_count integer DEFAULT 0 NOT NULL,
    like_count integer DEFAULT 0 NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[],
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.news OWNER TO bd;

--
-- Name: news_share_links; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.news_share_links (
    id text NOT NULL,
    news_id text NOT NULL,
    token text NOT NULL,
    channel text NOT NULL,
    created_by text NOT NULL,
    expires_at timestamp(3) without time zone,
    revoked_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.news_share_links OWNER TO bd;

--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.notification_preferences (
    id text NOT NULL,
    user_id text NOT NULL,
    type text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    quiet_start text,
    quiet_end text,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.notification_preferences OWNER TO bd;

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.notifications (
    id text NOT NULL,
    user_id text NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    link text,
    channel text DEFAULT 'inapp'::text NOT NULL,
    dedupe_key text,
    template_version integer DEFAULT 1 NOT NULL,
    read_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.notifications OWNER TO bd;

--
-- Name: outbox; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.outbox (
    id text NOT NULL,
    event_type text NOT NULL,
    payload jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    retry_count integer DEFAULT 0 NOT NULL,
    next_retry_at timestamp(3) without time zone,
    last_error text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    processed_at timestamp(3) without time zone
);


ALTER TABLE public.outbox OWNER TO bd;

--
-- Name: photos; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.photos (
    id text NOT NULL,
    album_id text NOT NULL,
    caption text,
    media_id text,
    sort integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.photos OWNER TO bd;

--
-- Name: points_adjustments; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.points_adjustments (
    id text NOT NULL,
    user_id text NOT NULL,
    points integer NOT NULL,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    requested_by text NOT NULL,
    reviewed_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.points_adjustments OWNER TO bd;

--
-- Name: points_daily_counters; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.points_daily_counters (
    id text NOT NULL,
    user_id text NOT NULL,
    date text NOT NULL,
    event_type text NOT NULL,
    count integer DEFAULT 0 NOT NULL,
    points integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.points_daily_counters OWNER TO bd;

--
-- Name: points_ledger; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.points_ledger (
    id text NOT NULL,
    user_id text NOT NULL,
    event_type text NOT NULL,
    event_id text NOT NULL,
    points integer NOT NULL,
    rule_version integer DEFAULT 1 NOT NULL,
    meta jsonb,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.points_ledger OWNER TO bd;

--
-- Name: points_rules; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.points_rules (
    id text NOT NULL,
    event_type text NOT NULL,
    points integer NOT NULL,
    daily_cap integer,
    enabled boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.points_rules OWNER TO bd;

--
-- Name: poll_options; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.poll_options (
    id text NOT NULL,
    poll_id text NOT NULL,
    text text NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    vote_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.poll_options OWNER TO bd;

--
-- Name: poll_votes; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.poll_votes (
    id text NOT NULL,
    poll_id text NOT NULL,
    option_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.poll_votes OWNER TO bd;

--
-- Name: polls; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.polls (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    multi boolean DEFAULT false NOT NULL,
    kind text DEFAULT 'poll'::text NOT NULL,
    anonymous boolean DEFAULT false NOT NULL,
    allow_revote boolean DEFAULT true NOT NULL,
    end_at timestamp(3) without time zone,
    status text DEFAULT 'draft'::text NOT NULL,
    author_id text NOT NULL,
    closed_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.polls OWNER TO bd;

--
-- Name: questions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.questions (
    id text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    author_id text NOT NULL,
    tags text[] DEFAULT ARRAY[]::text[],
    solved boolean DEFAULT false NOT NULL,
    accepted_answer_id text,
    view_count integer DEFAULT 0 NOT NULL,
    answer_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'published'::text NOT NULL,
    reject_reason text,
    reviewed_at timestamp(3) without time zone,
    accepted_at timestamp(3) without time zone,
    last_answered_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.questions OWNER TO bd;

--
-- Name: reactions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.reactions (
    id text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    user_id text NOT NULL,
    kind text DEFAULT 'like'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.reactions OWNER TO bd;

--
-- Name: resource_requests; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.resource_requests (
    id text NOT NULL,
    resource_id text NOT NULL,
    requester_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    message text,
    confirmed_at timestamp(3) without time zone,
    handled_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.resource_requests OWNER TO bd;

--
-- Name: resources; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.resources (
    id text NOT NULL,
    title text NOT NULL,
    kind text NOT NULL,
    description text,
    owner_id text NOT NULL,
    status text DEFAULT 'available'::text NOT NULL,
    want text,
    media_id text,
    completed_at timestamp(3) without time zone,
    offline_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.resources OWNER TO bd;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.roles (
    id text NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    permissions jsonb DEFAULT '[]'::jsonb NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.roles OWNER TO bd;

--
-- Name: search_queries; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.search_queries (
    id text NOT NULL,
    query_hash text NOT NULL,
    query_length integer NOT NULL,
    type text DEFAULT 'all'::text NOT NULL,
    result_count integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.search_queries OWNER TO bd;

--
-- Name: sessions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.sessions (
    id text NOT NULL,
    user_id text NOT NULL,
    refresh_token_hash text NOT NULL,
    family_id text NOT NULL,
    expires_at timestamp(3) without time zone NOT NULL,
    ip text,
    ua text,
    revoked_at timestamp(3) without time zone,
    replaced_by text,
    last_used_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.sessions OWNER TO bd;

--
-- Name: user_permissions; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.user_permissions (
    id text NOT NULL,
    user_id text NOT NULL,
    permission text NOT NULL,
    granted_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.user_permissions OWNER TO bd;

--
-- Name: user_points; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.user_points (
    id text NOT NULL,
    user_id text NOT NULL,
    total integer DEFAULT 0 NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.user_points OWNER TO bd;

--
-- Name: users; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.users (
    id text NOT NULL,
    wecom_user_id text NOT NULL,
    employee_no text,
    name text NOT NULL,
    dept_id text,
    title text,
    role text DEFAULT 'employee'::text NOT NULL,
    hire_date timestamp(3) without time zone,
    birthday timestamp(3) without time zone,
    birthday_visible boolean DEFAULT true NOT NULL,
    avatar_key text,
    status text DEFAULT 'active'::text NOT NULL,
    last_login_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone,
    username text,
    password_hash text
);


ALTER TABLE public.users OWNER TO bd;

--
-- Name: video_callback_events; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.video_callback_events (
    id text NOT NULL,
    video_id text,
    event_type text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.video_callback_events OWNER TO bd;

--
-- Name: video_reservations; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.video_reservations (
    id text NOT NULL,
    video_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.video_reservations OWNER TO bd;

--
-- Name: videos; Type: TABLE; Schema: public; Owner: bd
--

CREATE TABLE public.videos (
    id text NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    description text,
    host_id text,
    cover_key text,
    stream_url text,
    playback_url text,
    start_at timestamp(3) without time zone,
    end_at timestamp(3) without time zone,
    duration integer,
    viewers integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    playback_status text DEFAULT 'none'::text NOT NULL,
    transcode_status text DEFAULT 'none'::text NOT NULL,
    reservation_count integer DEFAULT 0 NOT NULL,
    published_at timestamp(3) without time zone,
    archived_at timestamp(3) without time zone,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    deleted_at timestamp(3) without time zone
);


ALTER TABLE public.videos OWNER TO bd;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
dd58a009-7a17-4b8b-a03d-94e467cc23a4	38a2ab479512779f53c272dae0190f78d30fb49852406b1d180f04b21ff3dd9d	2026-12-14 17:18:28.933453+08	0001_init	\N	\N	2026-12-14 17:18:28.348482+08	1
4a298f58-8363-4cb1-baf6-33b018d3455a	e5802497e8b8f598a876789ef45133bd0c3f27b0fba4d8309fa52710623fa734	2026-12-14 23:01:46.282303+08	0002_add_local_admin_credentials	\N	\N	2026-12-14 23:01:46.255687+08	1
\.


--
-- Data for Name: activities; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.activities (id, club_id, title, description, start_at, end_at, place, quota, status, created_by, published_at, rsvp_deadline_at, rsvp_closed_at, waitlist_enabled, joined_count, waitlist_count, cancelled_reason, cancelled_at, cancelled_by, archived_at, updated_by, version, created_at, updated_at, deleted_at) FROM stdin;
cdadf35d-9039-4f3e-a81c-c386d58c15eb	b91450ee-b51c-406a-a2b0-fb80fba439bf	周三夜跑 · 滨江线	集合点：公司一楼大堂。	2026-12-17 09:18:37.863	2026-12-17 10:48:37.863	滨江绿道	20	published	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:18:37.863	2026-12-16 09:18:37.863	\N	t	0	0	\N	\N	\N	\N	\N	1	2026-12-14 09:18:37.912	2026-12-14 09:37:51.533	\N
\.


--
-- Data for Name: activity_checkins; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.activity_checkins (id, activity_id, user_id, checked_at, operator_id, created_at) FROM stdin;
\.


--
-- Data for Name: activity_signups; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.activity_signups (id, activity_id, user_id, status, signup_at, cancelled_at, cancelled_reason, promoted_at, promotion_count, source, created_at, updated_at) FROM stdin;
7b543375-c20e-470a-861e-2817bb2fd0d6	cdadf35d-9039-4f3e-a81c-c386d58c15eb	485ccab6-382e-47b7-8673-3bbe1fec9f2a	cancelled	2026-12-14 09:37:51.514	2026-12-14 09:37:51.529	self_cancelled	\N	0	web	2026-12-14 09:37:51.514	2026-12-14 09:37:51.532
\.


--
-- Data for Name: admin_setting_approvals; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.admin_setting_approvals (id, key, version, requested_by, approved_by, status, created_at) FROM stdin;
\.


--
-- Data for Name: admin_setting_versions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.admin_setting_versions (id, key, version, value, created_by, created_at) FROM stdin;
52237b16-d3d5-43c1-b0ac-9f2f6e2b0327	ai.config	1	{"starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"]}	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 14:40:18.549
\.


--
-- Data for Name: admin_settings; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.admin_settings (id, key, value, version, updated_by, created_at, updated_at) FROM stdin;
1c08288a-bb9f-4dda-91ed-b6191450cf18	home.block.ai.enabled	false	1	\N	2026-12-14 09:18:37.807	2026-12-14 09:18:37.807
6945aba6-82db-4bfa-b6b9-5f8244744368	news.push.enabled	false	1	\N	2026-12-14 09:18:37.813	2026-12-14 09:18:37.813
8b70beae-ab6b-408e-bf49-6140ec8de09a	community.manifest	{"name": "桃花岛社区", "slogan": "让医疗更温暖", "company": "半岛医疗", "footerNote": "半岛医疗文化交流平台"}	1	\N	2026-12-14 09:18:37.819	2026-12-14 09:18:37.819
4eb8430c-7bf1-415a-aea3-5a27662f2e77	ai.config	{"starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"]}	1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 14:40:18.549	2026-12-14 14:40:18.549
60482b41-e9b0-4123-b89c-2975602cb28a	home.config	{"ai": {"enabled": false}, "feed": {"title": "社区新鲜事", "enabled": true}, "hero": {"ctaTo": "/forum", "title": "让每一次相遇，都成为温暖的开始", "eyebrow": "半岛医疗 · 桃花岛社区", "ctaLabel": "走进社区", "subtitle": "在这里，看见公司的此刻，也看见彼此。"}, "today": {"title": "今日岛上", "enabled": true}, "version": 1, "quickKeys": [{"to": "/news", "key": "news", "label": "半岛要闻"}, {"to": "/albums", "key": "albums", "label": "光影相册"}, {"to": "/videos", "key": "videos", "label": "视频与直播"}, {"to": "/festival", "key": "festival", "label": "节日关怀"}, {"to": "/docs", "key": "docs", "label": "知识库"}, {"to": "/forum", "key": "forum", "label": "桃花论坛"}]}	2	\N	2026-12-14 09:18:37.816	2026-12-14 09:18:37.816
\.


--
-- Data for Name: ai_chunks; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_chunks (id, source_type, source_id, title, section, content, embedding, visibility, department_ids, updated_at, invalidated_at) FROM stdin;
\.


--
-- Data for Name: ai_citations; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_citations (id, message_id, source_type, source_id, title, section, url, score) FROM stdin;
\.


--
-- Data for Name: ai_conversations; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_conversations (id, user_id, title, message_count, last_message_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: ai_eval_cases; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_eval_cases (id, question, expected, tags, created_at) FROM stdin;
\.


--
-- Data for Name: ai_eval_runs; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_eval_runs (id, case_id, result, latency_ms, created_at) FROM stdin;
\.


--
-- Data for Name: ai_feedback; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_feedback (id, message_id, user_id, helpful, reason, created_at) FROM stdin;
\.


--
-- Data for Name: ai_messages; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ai_messages (id, conversation_id, role, content, status, citations, tokens, latency_ms, feedback, model, request_id, error_code, finish_reason, partial, created_at) FROM stdin;
\.


--
-- Data for Name: albums; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.albums (id, title, description, cover_key, cover_photo_id, date, visibility, department_ids, owner_id, photo_count, version, created_at, updated_at, deleted_at) FROM stdin;
13964267-c6f2-4d93-8190-48f615e177d3	2026 年度团建 · 山海之间	把笑声留在海边，把彼此留在心里。	\N	\N	2026-10-18 00:00:00	all	{}	485ccab6-382e-47b7-8673-3bbe1fec9f2a	3	1	2026-12-14 09:18:37.876	2026-12-14 09:18:37.876	\N
d128cf7e-2e34-4ecb-ba1a-0b2e4cac0f98	临时权限测试相册	test	\N	\N	2026-12-15 00:00:00	all	{}	5591426b-bd98-48a0-98a7-8e1ebc646f3b	0	2	2026-12-15 13:49:16.065	2026-12-15 13:49:23.032	2026-12-15 13:49:23.032
f00a449b-682a-42e3-99b5-b550736f9a07	临时权限测试相册	test	\N	\N	2026-12-15 00:00:00	all	{}	5b97b7aa-cd77-4b72-b11e-71296187b3cf	0	2	2026-12-15 13:49:16.113	2026-12-15 13:49:23.068	2026-12-15 13:49:23.068
271a7bbf-a0f9-4882-ac0b-800b083c7369	审核员权限测试相册	test	\N	\N	2026-12-15 00:00:00	all	{}	485ccab6-382e-47b7-8673-3bbe1fec9f2a	0	2	2026-12-15 14:22:20.848	2026-12-15 14:22:20.871	2026-12-15 14:22:20.871
bd696943-69c2-4a49-878c-734710ab01d4	审核员权限测试相册	test	\N	\N	2026-12-15 00:00:00	all	{}	5591426b-bd98-48a0-98a7-8e1ebc646f3b	0	2	2026-12-15 14:22:20.914	2026-12-15 14:22:20.931	2026-12-15 14:22:20.931
\.


--
-- Data for Name: anniversary_events; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.anniversary_events (id, user_id, year, date, quote, status, popup_seen_at, created_at) FROM stdin;
\.


--
-- Data for Name: anniversary_wishes; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.anniversary_wishes (id, event_id, user_id, text, created_at, deleted_at) FROM stdin;
f365527b-1828-417f-bc5e-d7f1d6a61f7f	birthday:a629dcb2-87ba-423b-89b3-998a91a9b240:2026-12	dc264dee-bdd7-4a72-951c-d38bd10562b5	生日快乐，万事顺意！	2026-12-15 13:49:16.176	2026-12-15 13:49:23.1
\.


--
-- Data for Name: answer_votes; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.answer_votes (id, answer_id, user_id, created_at) FROM stdin;
\.


--
-- Data for Name: answers; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.answers (id, question_id, author_id, body, vote_count, accepted, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: app_grants; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.app_grants (id, app_id, scope_type, scope_id, created_at) FROM stdin;
\.


--
-- Data for Name: apps; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.apps (id, name, type, description, status, url, mount_type, permissions, sort, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: attachments; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.attachments (id, owner_type, owner_id, media_id, name, created_at) FROM stdin;
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.audit_logs (id, actor_id, action, target_type, target_id, before, after, ip, ua, request_id, created_at) FROM stdin;
417f6b42-a5cd-4abc-96e6-66f044535ebf	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:20:42.801
fa04fae4-91c2-4bba-9817-0dcd6dde5434	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:20:49.887
4a804052-5976-4144-a12a-5f61d4adeba8	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:22:19.731
715a8717-d1e2-4b90-b1c4-f0afdbd83453	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:23:11.352
26c81cf5-1ee5-49f0-a997-e572ce59cdb1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:24:08.803
9ddde6b8-472e-410f-b539-a879d911e2c9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:26:27.338
d009e765-dd88-43ad-9ff2-3202def5c41e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:29:12.679
2090b281-8715-4a6a-b6f1-293c80e6d306	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:34:31.431
333665b5-2429-4f7a-bd91-b102a5f5610b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:37:38.291
0ccf1dd6-0195-4f91-9ae5-7f39cbc080d2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:37:44.557
7a1cc570-02c9-496a-90f2-da5364ac2bbb	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:37:51.468
4f936aa9-d277-48c0-9ad7-00c82d254669	485ccab6-382e-47b7-8673-3bbe1fec9f2a	activity.rsvp	activity	cdadf35d-9039-4f3e-a81c-c386d58c15eb	\N	{"status": "joined", "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "waitlistPosition": null}	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	59d86125-97ae-48fc-ab5a-5156232114c9	2026-12-14 09:37:51.517
41f16769-5106-43b9-b422-22cc3ecc7cc7	485ccab6-382e-47b7-8673-3bbe1fec9f2a	club.joined	club	b91450ee-b51c-406a-a2b0-fb80fba439bf	\N	{"userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a"}	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	8a7e1d71-027c-4183-a3fe-8725e9dada34	2026-12-14 09:37:51.527
7ab41d22-c6b8-4fab-a751-6f49b9b2b4ce	485ccab6-382e-47b7-8673-3bbe1fec9f2a	activity.rsvp.cancelled	activity	cdadf35d-9039-4f3e-a81c-c386d58c15eb	{"status": "joined", "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a"}	{"promotedUserId": null}	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	398d0ccd-6db9-4830-af09-bba3ebe04c2b	2026-12-14 09:37:51.534
a7fe835a-76d6-433a-bc30-889b36d6b58e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:37:57.712
d94bed9d-fd14-43e8-9802-791203d06c20	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:39:45.918
5b286df4-d3d6-4b43-aa1f-62866197ba9d	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:40:52.477
f30fb384-7324-4f71-aa56-0ff83351ef2b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:40:58.484
c11019ee-f622-46cd-a345-261df031e020	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:41:08.106
d9bbe14a-6c7b-4659-8a9e-66e27d21294a	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:42:02.402
be17748e-61f7-4788-86a9-2ea4baffff16	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:42:19.779
72eead46-7874-4396-b90a-377d1bf8947c	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:43:20.689
6455e240-541f-40d3-bdc0-7c3273c8e444	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:44:12.694
3985cb47-9091-4052-8c05-17f432017858	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 09:45:46.639
7b55aaf0-f7bb-40f9-96ed-e6d4e52529fd	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	\N	2026-12-14 09:47:52.838
b5844730-00b0-4089-adbf-a380eb86c2a3	5b97b7aa-cd77-4b72-b11e-71296187b3cf	festival.claimed	festival	4edadc92-09bc-429c-b82b-ebd6264bf20c	\N	{"userId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "claimId": "e4f5652c-3276-4b59-bc55-0b667b7315d9", "claimedAt": "2026-12-14T09:50:49.396Z", "festivalId": "4edadc92-09bc-429c-b82b-ebd6264bf20c"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	fec2afb9-c17a-4d6a-85e8-df5aeede8c5c	2026-12-14 09:50:49.398
8199a93d-c674-4520-a2c7-0a065cad681e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:39:51.179
4831c374-c837-4c22-a1a4-79a99b4db0ec	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:01.379
74d40b54-09e3-4807-9bbd-19dd6d44f621	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:01.459
127f9750-c65a-4550-8ff1-cc6353ca3435	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:18.521
86f7be39-b20e-4a96-bf77-4c6d173d3428	5b97b7aa-cd77-4b72-b11e-71296187b3cf	admin.setting.updated	setting	ai.config	\N	{"value": {"starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"]}, "version": 1, "changeSummary": "初始化默认推荐问题"}	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	42edee0b-80b9-466d-9921-cdcc85606960	2026-12-14 14:40:18.553
3e9d90d7-eee8-4b2f-85ce-37cc247cddcb	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:28.272
e372a49f-fe6a-4e7e-afd8-9a18ef67b214	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:50.403
57fc48ff-1b05-4367-a233-854985170f87	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:56.739
10995bc3-c1b6-4b45-8406-3d6223479449	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 14:40:56.795
c6042eab-31bf-4db1-93d1-141163be43f0	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 15:04:41.537
6541e776-2e26-4226-a1ce-027980cd5d41	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 15:04:46.997
1722ba90-b453-4c13-8a8e-d80ba026f458	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 15:04:50.91
712d2623-adc3-4e60-9454-0063cf3f4a4f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 15:05:04.257
50cedc08-c91b-410a-8fd7-c36cc2a301e6	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-14 15:05:12.155
b04d05ae-5195-435b-8624-6d8a654e04e8	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	\N	2026-12-14 15:08:33.266
1d473255-2504-46e0-8b6e-63da0aa85439	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 05:11:17.154
a0c6b4bc-1d8a-4a8e-b98c-3bd7a0690f8f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	game.started	game_attempt	f084f2ff-88d3-41eb-a10d-bdd51ede2003	\N	{"quizCode": "onboarding", "questionCount": 5}	\N	\N	\N	2026-12-15 05:15:29.92
cbf4688b-bbd5-448f-bc3a-74c5f58c4109	5b97b7aa-cd77-4b72-b11e-71296187b3cf	poll.create	poll	c6dd73ad-4516-478f-874c-7dd3394f8fc1	\N	{"endAt": "2026-12-18T12:00:00.000Z", "title": "明年团建去哪里", "status": "open"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	4339c9f9-d3f6-4eed-8fd5-ff4829080084	2026-12-15 05:16:39.187
e0f68800-df92-479f-8a40-45e741ca3d95	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 06:30:42.343
3c36552e-7647-4a5b-a061-845f6387a359	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.period.created	honor_period	e410407f-9a37-470f-b71e-37606b2b18dc	\N	{"code": "q4_2026", "deadline": "2026-12-25T06:30:42.439Z"}	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	f80201b0-525b-49a6-8a8e-03b067588379	2026-12-15 06:30:42.445
66085da5-108e-49b5-909b-8bf08d0b1634	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	curl/8.23.0	\N	2026-12-15 06:33:02.329
cdcf1cb9-e17b-41e1-bd9e-9708359bee4f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	curl/8.23.0	\N	2026-12-15 06:33:14.485
6957c47e-7da8-48f5-b81d-1dacafd26052	5b97b7aa-cd77-4b72-b11e-71296187b3cf	game.started	game_attempt	6930e445-e8c2-4957-a9db-f98ba501c21d	\N	{"quizCode": "onboarding", "questionCount": 5}	\N	\N	\N	2026-12-15 06:33:50.985
ebb84ecf-c5e8-489a-aef5-c1b502dafbcb	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 06:58:43.809
92ac0b1f-405a-4fe3-b8ba-7a2b841b42f3	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	curl/8.23.0	\N	2026-12-15 06:59:07.659
df398237-d654-41ba-8625-82f680e091c4	5b97b7aa-cd77-4b72-b11e-71296187b3cf	card.issued	card	67d7d602-6175-4555-bfec-05911402f76e	\N	{"cardId": "67d7d602-6175-4555-bfec-05911402f76e", "toUser": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "fromUser": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "themeCode": "professional"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	c2afe534-0956-43bf-91bb-b3d831b45483	2026-12-15 08:06:16.201
cc8b6bfd-e91c-4a66-aff3-78b2115bcde9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.cast	honor_period	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	\N	{"source": "web", "candidateUserId": "dc264dee-bdd7-4a72-951c-d38bd10562b5"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	89e4ab0f-4ebf-4a82-972f-a44c6b1a9e61	2026-12-15 08:07:20.45
97e5c7bf-df28-42c3-95ea-2231e7dce92b	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:05.685
dc13fc56-57f0-470a-b8de-0259698afe37	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.revoked	honor_period	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	{"candidateUserId": "dc264dee-bdd7-4a72-951c-d38bd10562b5"}	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	4acdd5a7-0f6b-4e73-bec5-13e8810866b4	2026-12-15 08:07:22.48
3e5de0e4-298c-4921-a1cc-711e68a41301	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.period.created	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	\N	{"code": "annual_2026", "deadline": "2026-12-31T15:59:00.000Z"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	3fd823a0-337e-40df-8bb2-b4287dea03ab	2026-12-15 08:11:08.222
864bc3dc-d411-4204-856b-d46a5c5d31d8	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.candidate.added	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	\N	{"reason": "做了很多工作，工作非常饱满", "userId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	bc06e2fb-e50d-47cf-bea8-23411ba65461	2026-12-15 08:13:23.736
779fe6d9-13ce-4ccc-884c-c5f485e24b91	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.period.closed	honor_period	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	{"status": "open"}	{"reason": "管理员提前结束", "status": "closed"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	218c7b14-aca7-4ab7-9630-b9ea0fd0ad61	2026-12-15 08:13:43.157
adec4998-6da5-4608-a6f5-b7b757002c85	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 08:16:13.603
92ad7ed2-0e07-4d66-a60f-f84f48590ad6	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 08:16:28.683
5065cfbe-1447-4dad-b05c-715fb1f93194	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.candidate.added	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	\N	{"reason": "11111111111111111111111111", "userId": "d26286d5-0323-4712-a451-f730e48308cd"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2cbd17ca-06a8-44ef-85ff-1a55f1e5f0b0	2026-12-15 08:17:19.713
6c04d04c-e93b-42d4-8806-008e62f3eb1f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.period.opened	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	{"status": "draft"}	{"status": "open"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	468fc699-eb56-4ae9-b3b6-194398f2d3d8	2026-12-15 08:17:24.135
7776169d-44ee-40f2-8b38-bcdfb7b06a1e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.cast	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	\N	{"source": "web", "candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	f33ed772-79cb-4e82-ad8b-c27d4d4cc4a4	2026-12-15 08:17:25.639
2905560c-dc3b-42d7-b12d-b4e5832b0cb9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.cast	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	{"candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}	{"source": "web", "candidateUserId": "d26286d5-0323-4712-a451-f730e48308cd"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	b5080482-b3a4-4f2f-a7cb-f65829c0545a	2026-12-15 08:17:26.019
b547d141-29e0-4af3-b01f-dad1f5cea068	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.cast	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	{"candidateUserId": "d26286d5-0323-4712-a451-f730e48308cd"}	{"source": "web", "candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	565a7ed1-287f-4c60-8f67-e41f8d27fc8e	2026-12-15 08:17:27.837
691c47fb-c7ff-406c-bd87-071b331062bc	5b97b7aa-cd77-4b72-b11e-71296187b3cf	honor.vote.revoked	honor_period	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	{"candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	c612741d-413a-4de1-b8c5-a87176643b4f	2026-12-15 08:17:28.969
6274efb4-0c16-4adc-8827-2207dd3b5684	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 13:17:05.188
fb972577-4eb5-4a3f-bce0-cc041b0eb3f0	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 13:30:18.042
f5cb4c18-32c5-4315-b4bf-5c845480ee7f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 13:30:33.127
4602ff48-0546-4786-9612-87c136cda8a2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	resource.created	resource	3ed27ec8-fae5-4ec0-9bce-c73b6553c3f4	\N	{"kind": "give", "mediaId": null, "ownerId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "resourceId": "3ed27ec8-fae5-4ec0-9bce-c73b6553c3f4"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	c4b03205-49b2-4a9f-87e3-d61fdb1f4808	2026-12-15 13:42:43.158
162771db-f1ed-496d-b587-3f11363998b1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:01.85
d75c13b0-9df2-4a9c-9567-56000144e8c5	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:01.88
dc02e211-f9d4-4d89-8f59-c61fa932e4e6	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:01.906
a7fa28a9-3c20-4a11-89d1-7e0c17c395c2	5591426b-bd98-48a0-98a7-8e1ebc646f3b	auth.login	user	5591426b-bd98-48a0-98a7-8e1ebc646f3b	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:01.947
d2d09d57-6167-432e-a7f0-4d1a9771b5a6	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:01.981
d29023e2-73ec-48d7-b80a-045a5c059799	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:48:06.499
0e313933-eede-4a19-8206-2c7b47eab9ed	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	\N	2026-12-15 13:48:12.863
554067ad-0606-4992-8d8b-06c71ab52ea9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:05.656
d64fdf93-2e49-4b2a-84bf-7e27f97e2ad7	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:05.728
f029b99e-8297-48a1-9e5f-eeb2b18c7b15	5591426b-bd98-48a0-98a7-8e1ebc646f3b	auth.login	user	5591426b-bd98-48a0-98a7-8e1ebc646f3b	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:05.773
4200724e-0fb3-4df5-a319-fd56638a5409	5b97b7aa-cd77-4b72-b11e-71296187b3cf	forum.post.published	forum_post	45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc	\N	{"board": "chat", "title": "周末出游", "status": "published", "requestedReview": false}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	fe034690-2ab6-47ca-a29e-25428f1e1842	2026-12-15 13:49:07.736
63b1cb7c-f64f-4c0f-844f-f355e0340aca	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:15.917
31d98f5c-12b6-45ac-ac5b-29ac319dede8	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:15.959
b1b4793e-0bda-484e-bcf0-d1b1cbc56e21	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:15.981
46cdaeaf-8516-4f95-8435-717f8842f58d	5591426b-bd98-48a0-98a7-8e1ebc646f3b	auth.login	user	5591426b-bd98-48a0-98a7-8e1ebc646f3b	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:16
10a93e17-1aa2-4fdf-beb3-6abcefd4339c	5591426b-bd98-48a0-98a7-8e1ebc646f3b	album.created	album	d128cf7e-2e34-4ecb-ba1a-0b2e4cac0f98	\N	{"title": "临时权限测试相册", "visibility": "all", "departmentIds": []}	100.112.27.53	Python-urllib/3.13	e3d4fd47-3d70-4693-8c56-959a97ecbf5b	2026-12-15 13:49:16.07
89569228-09de-48bb-930d-0333115d9f41	5b97b7aa-cd77-4b72-b11e-71296187b3cf	album.created	album	f00a449b-682a-42e3-99b5-b550736f9a07	\N	{"title": "临时权限测试相册", "visibility": "all", "departmentIds": []}	100.112.27.53	Python-urllib/3.13	9635d6ca-7c0c-4d67-890f-e25e8d7e5fec	2026-12-15 13:49:16.114
7240384b-b1ab-4107-86d8-2d64c9a6cef4	dc264dee-bdd7-4a72-951c-d38bd10562b5	care.birthday_wish.created	anniversary_wish	f365527b-1828-417f-bc5e-d7f1d6a61f7f	\N	{"length": 10, "eventId": "birthday:a629dcb2-87ba-423b-89b3-998a91a9b240:2026-12", "authorId": "dc264dee-bdd7-4a72-951c-d38bd10562b5", "targetUserId": "a629dcb2-87ba-423b-89b3-998a91a9b240"}	100.112.27.53	Python-urllib/3.13	13f0cdb0-2880-4985-9ea4-f7401745e764	2026-12-15 13:49:16.177
2ed6215d-0152-4f1c-9b02-62bc785fbce1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	forum.post.liked	forum_post	45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc	\N	{"liked": true, "likeCount": 1}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	8642802e-ce8b-4599-b99e-fffa6a15aa8c	2026-12-15 13:49:18.949
97139a58-95a5-498c-85f8-dfc4ca12a3ea	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:22.98
bdb99bf4-2acb-4b74-82f1-469fe223d5b9	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:49:23.002
8aa1ba2f-b746-4e10-8058-e02bb1d67d8b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	album.deleted	album	d128cf7e-2e34-4ecb-ba1a-0b2e4cac0f98	{"title": "临时权限测试相册", "photoCount": 0}	\N	100.112.27.53	Python-urllib/3.13	b7d79bf9-a89c-42e9-a96e-8714b2442e82	2026-12-15 13:49:23.039
70641183-2fbb-4961-85b9-3531bc67f94b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	album.deleted	album	f00a449b-682a-42e3-99b5-b550736f9a07	{"title": "临时权限测试相册", "photoCount": 0}	\N	100.112.27.53	Python-urllib/3.13	0f44af45-8fb5-4509-abc0-821f0b26ee0c	2026-12-15 13:49:23.074
5d8ed1ac-d9b7-41aa-a880-1cf12303596b	dc264dee-bdd7-4a72-951c-d38bd10562b5	care.wish.deleted	anniversary_wish	f365527b-1828-417f-bc5e-d7f1d6a61f7f	{"eventId": "birthday:a629dcb2-87ba-423b-89b3-998a91a9b240:2026-12", "authorId": "dc264dee-bdd7-4a72-951c-d38bd10562b5"}	\N	100.112.27.53	Python-urllib/3.13	d0a049fb-a0b4-4766-a1a4-c1997c2c305f	2026-12-15 13:49:23.105
60cb2210-6408-4c3f-b705-71ba30f1830b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	2026-12-15 13:49:30.334
bcf3acc9-a157-48a6-a26a-3f076981d71d	5b97b7aa-cd77-4b72-b11e-71296187b3cf	kbar.created	kbar	b32370d6-a126-4c5f-922c-6a4316ea6928	\N	{"name": "羽毛球俱乐部", "ownerId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf"}	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	a0fa24b5-e667-4535-bece-7260195945e3	2026-12-15 13:49:50.506
eade7ab1-e7a4-4b96-8631-46e98b2770e5	5591426b-bd98-48a0-98a7-8e1ebc646f3b	auth.login	user	5591426b-bd98-48a0-98a7-8e1ebc646f3b	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:37.898
abd8b6a5-3eb8-4c8c-a0e3-3d051bb8984f	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:37.969
eeac0f8a-e607-4fd7-a724-dddd246268b5	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.025
3bd47753-b685-491a-992d-b5779be54bca	a629dcb2-87ba-423b-89b3-998a91a9b240	auth.login	user	a629dcb2-87ba-423b-89b3-998a91a9b240	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.079
07732a8f-a37c-44a8-86e2-ff5ee58b91da	e9f29757-2a55-4666-ae25-9c523b173fe7	auth.login	user	e9f29757-2a55-4666-ae25-9c523b173fe7	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.198
cf77c4dc-b49e-427b-b041-166533255be3	8bcf9494-638e-4a30-a6b5-9746da46f2ac	auth.login	user	8bcf9494-638e-4a30-a6b5-9746da46f2ac	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.255
c2a729e2-2c27-4acc-8768-2f29a6fe9023	d26286d5-0323-4712-a451-f730e48308cd	auth.login	user	d26286d5-0323-4712-a451-f730e48308cd	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.328
daeec109-acfc-4828-b250-360acdcd07cf	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 13:53:38.388
ca64dc4b-f740-47f1-bd9b-5ce59da774a4	5b97b7aa-cd77-4b72-b11e-71296187b3cf	forum.post.deleted	forum_post	45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc	{"status": "published", "authorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf"}	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	56e67a25-da77-43b7-ae71-c0ae938b99db	2026-12-15 14:09:09.031
6c2a4b45-9aec-4ba4-be49-ece4c2ae83cf	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	\N	2026-12-15 14:18:41.444
c908f6f7-4072-4361-aa0a-dab0013193d8	5b97b7aa-cd77-4b72-b11e-71296187b3cf	auth.login	user	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 14:22:20.634
a9eb8f4a-10f5-4051-a0fa-dc22b3700ab4	485ccab6-382e-47b7-8673-3bbe1fec9f2a	auth.login	user	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 14:22:20.655
d8652e7e-e96a-4f85-99f2-d0b0794bbac4	dc264dee-bdd7-4a72-951c-d38bd10562b5	auth.login	user	dc264dee-bdd7-4a72-951c-d38bd10562b5	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 14:22:20.707
8ebded20-3b6e-4703-94ef-b3bbe829487e	5591426b-bd98-48a0-98a7-8e1ebc646f3b	auth.login	user	5591426b-bd98-48a0-98a7-8e1ebc646f3b	\N	\N	100.112.27.53	Python-urllib/3.13	\N	2026-12-15 14:22:20.747
b17f2e1e-358e-4058-a2f6-1b9e3899fde7	485ccab6-382e-47b7-8673-3bbe1fec9f2a	album.created	album	271a7bbf-a0f9-4882-ac0b-800b083c7369	\N	{"title": "审核员权限测试相册", "visibility": "all", "departmentIds": []}	100.112.27.53	Python-urllib/3.13	833f8ef2-8950-44c9-8ebc-1a3ba72bc708	2026-12-15 14:22:20.854
1b5325cf-29b7-42a3-aaf3-3c4f7b488d92	5b97b7aa-cd77-4b72-b11e-71296187b3cf	album.deleted	album	271a7bbf-a0f9-4882-ac0b-800b083c7369	{"title": "审核员权限测试相册", "photoCount": 0}	\N	100.112.27.53	Python-urllib/3.13	74f1291a-408b-4beb-b76b-68cd300f43fe	2026-12-15 14:22:20.876
f4a7ec19-a888-4489-ba3b-0a20b2bf0a32	5591426b-bd98-48a0-98a7-8e1ebc646f3b	album.created	album	bd696943-69c2-4a49-878c-734710ab01d4	\N	{"title": "审核员权限测试相册", "visibility": "all", "departmentIds": []}	100.112.27.53	Python-urllib/3.13	c8936de3-9cb5-433f-adcd-9609ba0b3c13	2026-12-15 14:22:20.918
bba3bbe1-bc28-485d-9ad0-0d8fc8789e7e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	album.deleted	album	bd696943-69c2-4a49-878c-734710ab01d4	{"title": "审核员权限测试相册", "photoCount": 0}	\N	100.112.27.53	Python-urllib/3.13	91bd409d-a85f-4403-92b2-7a6594244454	2026-12-15 14:22:20.934
\.


--
-- Data for Name: card_redemptions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.card_redemptions (id, card_id, operator_id, place, created_at) FROM stdin;
\.


--
-- Data for Name: card_themes; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.card_themes (id, code, name, color, deep, front_key, slogan, en, active, sort) FROM stdin;
e14aaa54-a0fc-47ec-8a94-e7825ce81930	professional	专业	#F6C445	#7A5A10	\N	专业是半岛的底色	PROFESSIONAL	t	1
3cfed466-dde2-4f4b-84e8-486afd66fe05	innovation	创新	#1F5C8B	#0E3550	\N	把想法变成答案	INNOVATION	t	2
da2c7851-5b94-43e1-a53d-8ac1be3a99c0	customer	客户	#F49BC0	#8A2E52	\N	以客户之心为心	CUSTOMER	t	3
f75d0d76-4cee-431a-89ea-104d6cb6e783	collaboration	协同	#2FA36B	#135A38	\N	机构交流，拓展合作网络。	Institutional Exchange: Expanding Cooperation Networks	t	4
\.


--
-- Data for Name: cards; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.cards (id, theme_id, from_user_id, to_user_id, tag, message, code, status, expires_at, redeemed_at, redeemed_by, created_at, updated_at) FROM stdin;
67d7d602-6175-4555-bfec-05911402f76e	e14aaa54-a0fc-47ec-8a94-e7825ce81930	5b97b7aa-cd77-4b72-b11e-71296187b3cf	485ccab6-382e-47b7-8673-3bbe1fec9f2a	professional	你干的真棒	PEN-B858E0MY	issued	2027-03-15 08:06:16.197	\N	\N	2026-12-15 08:06:16.199	2026-12-15 08:06:16.199
\.


--
-- Data for Name: care_claims; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.care_claims (id, user_id, package_id, date, claimed_at, attendance_ref, created_at) FROM stdin;
\.


--
-- Data for Name: care_packages; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.care_packages (id, name, type, value, time_window, icon, description, active, sort) FROM stdin;
5f0190cd-5ed3-4c8d-8b90-864e4bfa1094	能量下午茶	drink	任选一杯	14:00-17:00	coffee	忙碌的下午，给自己一杯咖啡的时间。	t	1
760542a4-1627-42f0-b29e-f1ef5a25df23	温暖加班餐	meal	一份热餐	19:00-21:00	meal	晚归的灯，也有一碗热汤。	t	2
c5a39c1c-537b-476e-8820-83e8bae81495	生日小礼	gift	生日礼物一份	\N	gift	属于你的日子，社区与你一起记得。	t	3
\.


--
-- Data for Name: ceo_messages; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ceo_messages (id, author_id, dept, body, like_count, status, replied_at, pinned, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: ceo_replies; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.ceo_replies (id, message_id, author_id, body, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: club_members; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.club_members (id, club_id, user_id, role, created_at) FROM stdin;
6df993be-2e87-4272-be47-8aa49ed707bf	b91450ee-b51c-406a-a2b0-fb80fba439bf	5b97b7aa-cd77-4b72-b11e-71296187b3cf	owner	2026-12-14 09:18:37.907
f726d27f-ea3d-4cea-a56d-c0cadf9a71d6	b91450ee-b51c-406a-a2b0-fb80fba439bf	485ccab6-382e-47b7-8673-3bbe1fec9f2a	member	2026-12-14 09:37:51.526
\.


--
-- Data for Name: clubs; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.clubs (id, name, icon, description, member_count, owner_id, created_at, updated_at) FROM stdin;
b91450ee-b51c-406a-a2b0-fb80fba439bf	半岛跑步俱乐部	run	每周三傍晚，一起跑过城市的灯。	2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:18:37.904	2026-12-14 09:37:51.526
\.


--
-- Data for Name: coffee_gifts; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.coffee_gifts (id, event_id, from_user_id, to_user_id, created_at) FROM stdin;
\.


--
-- Data for Name: comments; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.comments (id, post_id, author_id, body, parent_id, deleted_by, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: content_reviews; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.content_reviews (id, target_type, target_id, status, submitted_by, reviewer_id, reason, reviewed_at, version, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.departments (id, name, "parentId", path, sort, "wecomDeptId", created_at, updated_at) FROM stdin;
73062541-5f33-4181-a166-f7c18ae4e0a7	总办	\N	\N	1	\N	2026-12-14 09:18:37.751	2026-12-14 09:18:37.751
56d0f7cb-0ad9-4e9a-ac4e-f71a56a24617	人力资源部	\N	\N	2	\N	2026-12-14 09:18:37.756	2026-12-14 09:18:37.756
f7f5c228-b317-4021-b983-d2e94bc405da	市场部	\N	\N	3	\N	2026-12-14 09:18:37.757	2026-12-14 09:18:37.757
429187a0-05be-496c-b560-e9fec615acb1	研发中心	\N	\N	4	\N	2026-12-14 09:18:37.759	2026-12-14 09:18:37.759
5f53a61a-71d2-4a22-a390-bc8eb4ecb898	设计部	\N	\N	5	\N	2026-12-14 09:18:37.76	2026-12-14 09:18:37.76
8f749587-676a-4a28-af96-32c17f3bdfba	客户成功部	\N	\N	6	\N	2026-12-14 09:18:37.762	2026-12-14 09:18:37.762
\.


--
-- Data for Name: directory_sync_runs; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.directory_sync_runs (id, kind, status, stats, started_at, finished_at, error) FROM stdin;
\.


--
-- Data for Name: doc_feedback; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.doc_feedback (id, doc_id, user_id, helpful, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: doc_versions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.doc_versions (id, doc_id, version, title, body, created_by, created_at) FROM stdin;
\.


--
-- Data for Name: docs; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.docs (id, title, category, summary, body, author_id, visibility, department_ids, version, view_count, status, published_at, updated_by, created_at, updated_at, deleted_at) FROM stdin;
931807ce-cd5b-4d9d-8d5a-020b5dec601e	新人入职指南	onboarding	入职第一周需要知道的一切。	[{"text": "欢迎加入半岛", "type": "heading"}, {"text": "请先完成账号激活，并阅读《半岛文化手册》。", "type": "paragraph"}, {"type": "list", "items": ["领取工位与设备", "加入部门群", "完成新人闯关"]}]	485ccab6-382e-47b7-8673-3bbe1fec9f2a	all	{}	1	312	published	2026-12-14 09:18:37.863	\N	2026-12-14 09:18:37.898	2026-12-14 09:18:37.898	\N
9cd0a4fd-b584-4853-9d45-1022afd5a8e8	内容发布规范	operation	论坛、新闻与相册的发布与审核约定。	[{"text": "所有对外可见内容均需经过审核，请勿发布敏感信息。", "type": "paragraph"}]	5b97b7aa-cd77-4b72-b11e-71296187b3cf	all	{}	1	97	published	2026-12-14 09:18:37.863	\N	2026-12-14 09:18:37.898	2026-12-14 09:18:37.898	\N
\.


--
-- Data for Name: festival_blessings; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.festival_blessings (id, festival_id, user_id, text, status, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: festival_claims; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.festival_claims (id, festival_id, user_id, claimed_at) FROM stdin;
e4f5652c-3276-4b59-bc55-0b667b7315d9	4edadc92-09bc-429c-b82b-ebd6264bf20c	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:50:49.396
\.


--
-- Data for Name: festivals; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.festivals (id, name, icon, date, description, gift, status, blessing_read_only, past, created_at, updated_at, deleted_at) FROM stdin;
4edadc92-09bc-429c-b82b-ebd6264bf20c	元旦	sunrise	2027-01-01 00:00:00	新的一年，愿你所行皆坦途，所愿皆成真。	新年福袋	active	f	\N	2026-12-14 09:18:37.891	2026-12-14 09:18:37.891	\N
\.


--
-- Data for Name: forum_posts; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.forum_posts (id, board, title, body, author_id, status, reject_reason, like_count, comment_count, tags, pinned, reviewed_at, reviewer_id, published_at, edited_at, deleted_by, version, created_at, updated_at, deleted_at) FROM stdin;
45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc	chat	周末出游	深圳周边有适合周末出游的好地方吗，想出去玩	5b97b7aa-cd77-4b72-b11e-71296187b3cf	published	\N	1	0	{出游}	f	\N	\N	2026-12-15 13:49:07.728	\N	5b97b7aa-cd77-4b72-b11e-71296187b3cf	1	2026-12-15 13:49:07.732	2026-12-15 14:09:09.026	2026-12-15 14:09:09.025
\.


--
-- Data for Name: game_attempts; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.game_attempts (id, user_id, status, score, correct_count, answers, best_before, best_after, started_at, submitted_at) FROM stdin;
f084f2ff-88d3-41eb-a10d-bdd51ede2003	5b97b7aa-cd77-4b72-b11e-71296187b3cf	abandoned	0	0	\N	\N	\N	2026-12-15 05:15:29.917	\N
6930e445-e8c2-4957-a9db-f98ba501c21d	5b97b7aa-cd77-4b72-b11e-71296187b3cf	in_progress	0	0	\N	\N	\N	2026-12-15 06:33:50.983	\N
\.


--
-- Data for Name: game_questions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.game_questions (id, stem, options, answer_index, explanation, status, sort, created_at, updated_at) FROM stdin;
87e9c2df-942f-4814-b134-05c79bbd5e84	半岛医疗的使命是什么？	["让医疗更温暖", "让医疗更专业", "为客户创造价值", "让每个人更健康"]	0	使命：让医疗更温暖。	published	1	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
19a483e2-0806-4cfa-8158-bc2a796a9ffc	提交论坛帖子后，通常需要经过什么流程？	["直接发布", "运营审核后发布", "CEO 审批", "无需任何流程"]	1	论坛内容采用先审后发。	published	2	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
14e42f24-6f4d-4195-9614-b75d00b5f8b8	点赞卡送出后，收卡人如何兑现？	["自动到账", "由运营统一发放", "到指定地点出示卡码核销", "联系 HR 领取"]	2	凭卡码线下核销。	published	3	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
aec9fdff-66ee-4c5e-9250-1549935c2137	知识库文档的可见范围可以设置为什么？	["仅自己", "全员或指定部门", "仅管理员", "仅本部门"]	1	支持全员可见或按部门授权。	published	4	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
d2ab2d4f-d955-406e-9a74-58d0ea0c7dd2	活动名额已满时，报名会进入哪里？	["直接失败", "候选池", "候补队列", "自动扩容"]	2	开启候补时进入候补队列。	published	5	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
\.


--
-- Data for Name: honor_candidates; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.honor_candidates (id, period_id, user_id, reason, base_votes, status, vote_count, created_at, updated_at) FROM stdin;
8b5983e5-bbc8-412a-a317-7c634696bf50	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	a629dcb2-87ba-423b-89b3-998a91a9b240	主导前端组件库重构，让三个业务模块的开发效率明显提升，并主动补全了无障碍适配。	0	active	0	2026-12-15 14:57:01.373	2026-12-15 14:57:19.037
cff82247-7aca-4f48-8e47-1792421d79b9	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	8bcf9494-638e-4a30-a6b5-9746da46f2ac	用一组系列视觉重新梳理了社区的内容气质，几乎每个重要节点都能看到她的细致打磨。	0	active	0	2026-12-15 14:57:01.373	2026-12-15 14:57:19.037
5f301894-6220-441e-ad43-b8ce80884a65	5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	dc264dee-bdd7-4a72-951c-d38bd10562b5	把品牌活动做成了一次次有温度的内部沟通，季度传播项目全部按时高质量落地。	0	active	0	2026-12-15 14:57:01.373	2026-12-15 14:57:19.037
df57766b-0e1e-4b4e-8fea-146d02b44c18	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	8bcf9494-638e-4a30-a6b5-9746da46f2ac	做了很多工作，工作非常饱满	0	active	0	2026-12-15 08:13:23.734	2026-12-15 08:13:23.734
8d441019-e7a1-42d5-9443-d9221ad971b4	c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	d26286d5-0323-4712-a451-f730e48308cd	11111111111111111111111111	0	active	0	2026-12-15 08:17:19.707	2026-12-15 08:17:19.707
\.


--
-- Data for Name: honor_periods; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.honor_periods (id, code, label, title, deadline, status, rules, published_at, created_at, updated_at) FROM stdin;
5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	q4_2026	2026 Q4	季度之星 · 评选中	2026-12-29 14:57:19.037	closed	"每人一票，可在截止前改投；候选人不能给自己投票。"	\N	2026-12-14 09:18:37.929	2026-12-15 08:13:43.155
c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0	annual_2026	2026 年度	年度优秀员工 · 评选中	2026-12-31 15:59:00	open	\N	\N	2026-12-15 08:11:08.219	2026-12-15 08:17:24.134
\.


--
-- Data for Name: honor_results; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.honor_results (id, period_id, award, user_id, quote, story, tags, featured, created_at) FROM stdin;
\.


--
-- Data for Name: honor_votes; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.honor_votes (id, period_id, candidate_user_id, voter_id, created_at) FROM stdin;
\.


--
-- Data for Name: kbar_members; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.kbar_members (id, kbar_id, user_id, role, created_at) FROM stdin;
51cd1bd6-d922-4b8c-afdc-2b151976a43b	b32370d6-a126-4c5f-922c-6a4316ea6928	5b97b7aa-cd77-4b72-b11e-71296187b3cf	owner	2026-12-15 13:49:50.503
\.


--
-- Data for Name: kbar_posts; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.kbar_posts (id, kbar_id, author_id, body, like_count, status, pinned, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: kbars; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.kbars (id, name, icon, description, owner_id, member_count, created_at, updated_at) FROM stdin;
b32370d6-a126-4c5f-922c-6a4316ea6928	羽毛球俱乐部	羽	半岛医疗羽毛球俱乐部	5b97b7aa-cd77-4b72-b11e-71296187b3cf	1	2026-12-15 13:49:50.502	2026-12-15 13:49:50.502
\.


--
-- Data for Name: media_assets; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.media_assets (id, owner_id, key, mime, size, width, height, status, variants, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: news; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.news (id, category, title, summary, body, cover_key, author_id, status, pinned, featured, source, schedule_at, published_at, archived_at, view_count, like_count, tags, version, created_at, updated_at, deleted_at) FROM stdin;
d187eac4-ef2c-4702-ad12-460f4e79bb63	company	桃花岛社区正式上线：把半岛的故事，写在一起	从今天起，新闻、相册、视频、知识与活动，都在一个地方相遇。	[{"text": "经过数月的筹备，桃花岛社区今天正式与大家见面。", "type": "paragraph"}, {"text": "这里不是又一个工作系统，而是一块属于半岛人的文化自留地：记录值得记住的时刻，也让彼此被看见。", "type": "paragraph"}, {"text": "岛上有什么", "type": "heading"}, {"text": "半岛要闻、光影相册、视频与直播、节日关怀、知识库，以及正在生长的论坛与问答。", "type": "paragraph"}]	\N	485ccab6-382e-47b7-8673-3bbe1fec9f2a	published	t	t	\N	\N	2026-12-14 09:18:37.863	\N	128	0	{上线,社区}	1	2026-12-14 09:18:37.868	2026-12-14 09:18:37.868	\N
28ce7c77-f5e7-425c-ab0c-9ce6d878d502	culture	一封写给半岛人的信：我们为什么做桃花岛	技术让距离变短，文化让人心靠近。	[{"text": "我们相信，一家公司的温度，藏在那些没有被 KPI 记录的时刻里。", "type": "paragraph"}, {"text": "桃花岛想做的，是给这些时刻一个安放的位置。", "type": "paragraph"}]	\N	5b97b7aa-cd77-4b72-b11e-71296187b3cf	published	f	t	\N	\N	2026-12-13 09:18:37.863	\N	86	0	{文化}	1	2026-12-14 09:18:37.871	2026-12-14 09:18:37.871	\N
aff03225-03dc-4329-a6a6-8fa62841b515	company	十二月员工关怀计划：冬日里的一杯热饮	本月起，关怀中心新增冬日热饮与加班餐。	[{"text": "详情请前往「关怀中心」查看并领取。", "type": "paragraph"}]	\N	485ccab6-382e-47b7-8673-3bbe1fec9f2a	published	f	f	\N	\N	2026-12-12 09:18:37.863	\N	54	0	{关怀}	1	2026-12-14 09:18:37.872	2026-12-14 09:18:37.872	\N
\.


--
-- Data for Name: news_share_links; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.news_share_links (id, news_id, token, channel, created_by, expires_at, revoked_at, created_at) FROM stdin;
\.


--
-- Data for Name: notification_preferences; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.notification_preferences (id, user_id, type, enabled, quiet_start, quiet_end, updated_at) FROM stdin;
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.notifications (id, user_id, type, title, body, link, channel, dedupe_key, template_version, read_at, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: outbox; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.outbox (id, event_type, payload, status, retry_count, next_retry_at, last_error, created_at, processed_at) FROM stdin;
a250c001-3c38-4674-b8b2-1cd1fd0ec23f	activity.joined	{"data": {"clubId": "b91450ee-b51c-406a-a2b0-fb80fba439bf", "status": "joined", "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "signupId": "7b543375-c20e-470a-861e-2817bb2fd0d6", "activityId": "cdadf35d-9039-4f3e-a81c-c386d58c15eb", "signupCreatedAt": "2026-12-14T09:37:51.514Z"}, "actorId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "eventId": "4fc1480b-5425-4049-ad8e-37cd8edce2a0", "version": 1, "eventType": "activity.joined", "occurredAt": "2026-12-14T09:37:51.517Z"}	pending	0	\N	\N	2026-12-14 09:37:51.518	\N
6b3dee24-7ed5-4132-826b-4feed9e92285	festival.claimed	{"data": {"userId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "claimId": "e4f5652c-3276-4b59-bc55-0b667b7315d9", "claimedAt": "2026-12-14T09:50:49.396Z", "festivalId": "4edadc92-09bc-429c-b82b-ebd6264bf20c"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "45febf34-62c7-45e6-8472-a8249087f5c2", "version": 1, "eventType": "festival.claimed", "occurredAt": "2026-12-14T09:50:49.399Z"}	pending	0	\N	\N	2026-12-14 09:50:49.4	\N
3fe24d3b-c423-4d59-9d75-62313ec224e9	admin.settings.updated	{"data": {"key": "ai.config", "version": 1, "effectiveAt": "2026-12-14T14:40:18.549Z"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "3df66657-2444-4473-b3fd-ccb806c95819", "version": 1, "eventType": "admin.settings.updated", "occurredAt": "2026-12-14T14:40:18.553Z"}	pending	0	\N	\N	2026-12-14 14:40:18.554	\N
17f2fd86-6f89-4672-a1b3-38befe473ed2	honor.period.created	{"data": {"code": "q4_2026", "deadline": "2026-12-25T06:30:42.439Z", "periodId": "e410407f-9a37-470f-b71e-37606b2b18dc"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "9a39f19f-47dd-42f4-80c8-60711e9416a4", "version": 1, "eventType": "honor.period.created", "occurredAt": "2026-12-15T06:30:42.445Z"}	pending	0	\N	\N	2026-12-15 06:30:42.446	\N
eabdbd5d-7e4c-4334-9ce3-70dab93ced5b	card.issued	{"data": {"cardId": "67d7d602-6175-4555-bfec-05911402f76e", "eventId": "card:67d7d602-6175-4555-bfec-05911402f76e:issued", "toUserId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "themeCode": "professional", "fromUserId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "3d79fb32-405f-43d4-8e24-38012bcb8650", "version": 1, "eventType": "card.issued", "occurredAt": "2026-12-15T08:06:16.202Z"}	pending	0	\N	\N	2026-12-15 08:06:16.203	\N
09abbf40-2c7e-42e8-9d42-dfc9b395ea7d	points.earned	{"data": {"cardId": "67d7d602-6175-4555-bfec-05911402f76e", "points": 2, "userId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "67d7d602-6175-4555-bfec-05911402f76e:sender", "eventType": "card_sent"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "c6986af1-db7f-4c51-b242-2793893e3144", "version": 1, "eventType": "points.earned", "occurredAt": "2026-12-15T08:06:16.203Z"}	pending	0	\N	\N	2026-12-15 08:06:16.205	\N
6b234eb0-e4e5-4311-b8ca-dab277a686ab	points.earned	{"data": {"cardId": "67d7d602-6175-4555-bfec-05911402f76e", "points": 2, "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "eventId": "67d7d602-6175-4555-bfec-05911402f76e:recipient", "eventType": "card_received"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "93bb5367-6322-4e2d-8166-faddd9f40f16", "version": 1, "eventType": "points.earned", "occurredAt": "2026-12-15T08:06:16.204Z"}	pending	0	\N	\N	2026-12-15 08:06:16.206	\N
43d1025c-b7f9-476b-a751-d6a3b3beb2d1	notification.requested	{"data": {"cardId": "67d7d602-6175-4555-bfec-05911402f76e", "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "template": "card.received"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "c7ae75f6-49ad-4a31-964b-3e4df3786955", "version": 1, "eventType": "notification.requested", "occurredAt": "2026-12-15T08:06:16.205Z"}	pending	0	\N	\N	2026-12-15 08:06:16.206	\N
49a5addf-735c-4c7e-9c89-9dd55f782e53	honor.vote.cast	{"data": {"votedAt": "2026-12-15T08:07:20.441Z", "voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "5f569fb3-c67e-4525-8b0d-38b8a7f9d06f", "changedFrom": null, "candidateUserId": "dc264dee-bdd7-4a72-951c-d38bd10562b5"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "7c3dd0c8-c2fa-416a-ae31-3d8e7b6ccad2", "version": 1, "eventType": "honor.vote.cast", "occurredAt": "2026-12-15T08:07:20.450Z"}	pending	0	\N	\N	2026-12-15 08:07:20.451	\N
3038d58a-944f-494b-86fd-c0c25db993e8	honor.vote.revoked	{"data": {"voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "5f569fb3-c67e-4525-8b0d-38b8a7f9d06f", "revokedAt": "2026-12-15T08:07:22.481Z", "candidateUserId": "dc264dee-bdd7-4a72-951c-d38bd10562b5"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "660da119-f395-4e9f-b174-41b89439b50a", "version": 1, "eventType": "honor.vote.revoked", "occurredAt": "2026-12-15T08:07:22.481Z"}	pending	0	\N	\N	2026-12-15 08:07:22.482	\N
4fae6046-0009-44cb-8663-4989729bb317	honor.period.created	{"data": {"code": "annual_2026", "deadline": "2026-12-31T15:59:00.000Z", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "81ffab55-9397-45b4-b1a9-af9dba35c899", "version": 1, "eventType": "honor.period.created", "occurredAt": "2026-12-15T08:11:08.223Z"}	pending	0	\N	\N	2026-12-15 08:11:08.224	\N
f832aba8-c6b1-4273-b3ce-8cc18e2e513f	honor.candidate.changed	{"data": {"action": "added", "userId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "8ada66d3-db73-4557-97f2-a87a45e8ce6f", "version": 1, "eventType": "honor.candidate.changed", "occurredAt": "2026-12-15T08:13:23.737Z"}	pending	0	\N	\N	2026-12-15 08:13:23.738	\N
4d921b48-4217-4132-a92f-06abb6f1e901	honor.period.closed	{"data": {"reason": "管理员提前结束", "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "closedAt": "2026-12-15T08:13:43.157Z", "periodId": "5f569fb3-c67e-4525-8b0d-38b8a7f9d06f"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "1641a70c-e427-41fe-a6fc-ab88d18106b2", "version": 1, "eventType": "honor.period.closed", "occurredAt": "2026-12-15T08:13:43.157Z"}	pending	0	\N	\N	2026-12-15 08:13:43.158	\N
9f1c3b90-490f-4cc7-afdb-a2826b4b0866	honor.candidate.changed	{"data": {"action": "added", "userId": "d26286d5-0323-4712-a451-f730e48308cd", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "763ed177-4062-4ec4-b633-eb67e5587c56", "version": 1, "eventType": "honor.candidate.changed", "occurredAt": "2026-12-15T08:17:19.713Z"}	pending	0	\N	\N	2026-12-15 08:17:19.715	\N
6893f4fe-bfee-4482-800b-973c3c1709a2	honor.period.opened	{"data": {"periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "7f328d14-6810-4ce1-b8de-d8cb6db99565", "version": 1, "eventType": "honor.period.opened", "occurredAt": "2026-12-15T08:17:24.135Z"}	pending	0	\N	\N	2026-12-15 08:17:24.136	\N
48d6f81e-166c-4048-b8cb-ace6d7ec400c	honor.vote.cast	{"data": {"votedAt": "2026-12-15T08:17:25.637Z", "voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0", "changedFrom": null, "candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "7e67601d-5db7-4ebb-b05c-d07e61bb6e8a", "version": 1, "eventType": "honor.vote.cast", "occurredAt": "2026-12-15T08:17:25.638Z"}	pending	0	\N	\N	2026-12-15 08:17:25.64	\N
a8fd1202-a983-4e5f-b29e-7bb100cc09b6	honor.vote.cast	{"data": {"votedAt": "2026-12-15T08:17:25.637Z", "voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0", "changedFrom": "8bcf9494-638e-4a30-a6b5-9746da46f2ac", "candidateUserId": "d26286d5-0323-4712-a451-f730e48308cd"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "61438c34-8dce-4af1-92dd-cde9e054cb89", "version": 1, "eventType": "honor.vote.cast", "occurredAt": "2026-12-15T08:17:26.019Z"}	pending	0	\N	\N	2026-12-15 08:17:26.02	\N
657b0cf0-966b-4061-bfb5-999e66298aad	honor.vote.cast	{"data": {"votedAt": "2026-12-15T08:17:25.637Z", "voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0", "changedFrom": "d26286d5-0323-4712-a451-f730e48308cd", "candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "5152db26-3c31-4440-854e-ff0cc1a0d242", "version": 1, "eventType": "honor.vote.cast", "occurredAt": "2026-12-15T08:17:27.836Z"}	pending	0	\N	\N	2026-12-15 08:17:27.838	\N
1cedee56-65f0-4e09-afca-646d093edae1	honor.vote.revoked	{"data": {"voterId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "periodId": "c51ce5f1-c94d-42f5-b5e1-46250d4fa0b0", "revokedAt": "2026-12-15T08:17:28.968Z", "candidateUserId": "8bcf9494-638e-4a30-a6b5-9746da46f2ac"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "4ff7cf95-b83a-4e71-bac8-8c72f7da0ce2", "version": 1, "eventType": "honor.vote.revoked", "occurredAt": "2026-12-15T08:17:28.968Z"}	pending	0	\N	\N	2026-12-15 08:17:28.97	\N
b1ca1df0-3968-43ee-b038-edf1fb609fd6	resource.created	{"data": {"kind": "give", "status": "available", "ownerId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "resourceId": "3ed27ec8-fae5-4ec0-9bce-c73b6553c3f4"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "8899cf20-73ee-4c1d-b5fe-f5fc14b82190", "version": 1, "eventType": "resource.created", "occurredAt": "2026-12-15T13:42:43.158Z"}	pending	0	\N	\N	2026-12-15 13:42:43.159	\N
cd0a19ef-ba64-429c-9e82-e77486a91dfc	search.reindex	{"data": {"id": "3ed27ec8-fae5-4ec0-9bce-c73b6553c3f4", "type": "resources", "action": "upsert"}, "actorId": null, "eventId": "cb0fbba6-1cfd-46e5-bdfd-050fedc60b0a", "version": 1, "eventType": "search.reindex", "occurredAt": "2026-12-15T13:42:43.162Z"}	pending	0	\N	\N	2026-12-15 13:42:43.163	\N
a77c4a77-7418-414f-a6f7-560dc1adb488	post.published	{"data": {"postId": "45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc", "eventId": "forum_post:45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc", "authorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "845770b4-d7ff-4f45-b97e-1d124c6c2aff", "version": 1, "eventType": "post.published", "occurredAt": "2026-12-15T13:49:07.733Z"}	pending	0	\N	\N	2026-12-15 13:49:07.737	\N
abc31b76-e0bb-4689-bfae-84295f4f9b05	search.reindex	{"data": {"id": "45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc", "type": "forum_post", "action": "upsert"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "34dd7af6-2093-40d0-9fad-99e2b140f6a5", "version": 1, "eventType": "search.reindex", "occurredAt": "2026-12-15T13:49:07.734Z"}	pending	0	\N	\N	2026-12-15 13:49:07.738	\N
d14343b3-6fdf-4e57-961e-775b3538dc6d	album.created	{"data": {"actorId": "5591426b-bd98-48a0-98a7-8e1ebc646f3b", "albumId": "d128cf7e-2e34-4ecb-ba1a-0b2e4cac0f98", "visibility": "all"}, "actorId": "5591426b-bd98-48a0-98a7-8e1ebc646f3b", "eventId": "208d598f-2ebf-4ff6-97b0-a5ad4b4aae85", "version": 1, "eventType": "album.created", "occurredAt": "2026-12-15T13:49:16.067Z"}	pending	0	\N	\N	2026-12-15 13:49:16.071	\N
decb2493-b9be-43a7-bdbc-a3ae17fab904	album.created	{"data": {"actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "albumId": "f00a449b-682a-42e3-99b5-b550736f9a07", "visibility": "all"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "116a2273-afde-440c-8b03-9aae13f62344", "version": 1, "eventType": "album.created", "occurredAt": "2026-12-15T13:49:16.112Z"}	pending	0	\N	\N	2026-12-15 13:49:16.116	\N
14560cec-d001-46a9-8e49-ff245b73d1ae	care.birthday_wish.created	{"data": {"wishId": "f365527b-1828-417f-bc5e-d7f1d6a61f7f", "eventId": "birthday:a629dcb2-87ba-423b-89b3-998a91a9b240:2026-12", "authorId": "dc264dee-bdd7-4a72-951c-d38bd10562b5", "targetUserId": "a629dcb2-87ba-423b-89b3-998a91a9b240"}, "actorId": "dc264dee-bdd7-4a72-951c-d38bd10562b5", "eventId": "bb460816-d2ae-41c2-a342-a80260c20f1b", "version": 1, "eventType": "care.birthday_wish.created", "occurredAt": "2026-12-15T13:49:16.175Z"}	pending	0	\N	\N	2026-12-15 13:49:16.179	\N
7726e23b-70b7-489e-8acd-e8c8b0ba1b3d	album.deleted	{"data": {"actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "albumId": "d128cf7e-2e34-4ecb-ba1a-0b2e4cac0f98"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "1c9f80ee-f9e6-4b9a-a2bd-ae118e7adac3", "version": 1, "eventType": "album.deleted", "occurredAt": "2026-12-15T13:49:23.036Z"}	pending	0	\N	\N	2026-12-15 13:49:23.04	\N
0ab76def-40d4-4ea9-b73c-cdc4934ac710	album.deleted	{"data": {"actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "albumId": "f00a449b-682a-42e3-99b5-b550736f9a07"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "b169da7d-9b8b-490f-aa16-9fefdff72bdf", "version": 1, "eventType": "album.deleted", "occurredAt": "2026-12-15T13:49:23.071Z"}	pending	0	\N	\N	2026-12-15 13:49:23.074	\N
64d5883b-fcdc-4e97-852a-c28c19665f6e	search.reindex	{"data": {"id": "45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc", "type": "forum_post", "action": "delete"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "6604c7d6-fb72-48a5-9bfd-8e532d3dbefb", "version": 1, "eventType": "search.reindex", "occurredAt": "2026-12-15T14:09:09.032Z"}	pending	0	\N	\N	2026-12-15 14:09:09.033	\N
bfefff53-43ad-45d1-976b-8a1660080b2c	album.created	{"data": {"actorId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "albumId": "271a7bbf-a0f9-4882-ac0b-800b083c7369", "visibility": "all"}, "actorId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "eventId": "1bcbf437-fca7-4356-b819-598b62daf50d", "version": 1, "eventType": "album.created", "occurredAt": "2026-12-15T14:22:20.855Z"}	pending	0	\N	\N	2026-12-15 14:22:20.856	\N
87e97769-fa8c-4d19-84a2-954b2a012f93	album.deleted	{"data": {"actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "albumId": "271a7bbf-a0f9-4882-ac0b-800b083c7369"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "407323f5-f12d-49de-b6aa-71d994bd67ef", "version": 1, "eventType": "album.deleted", "occurredAt": "2026-12-15T14:22:20.876Z"}	pending	0	\N	\N	2026-12-15 14:22:20.877	\N
d9c3db31-7034-484e-8e13-9c8877d28488	album.created	{"data": {"actorId": "5591426b-bd98-48a0-98a7-8e1ebc646f3b", "albumId": "bd696943-69c2-4a49-878c-734710ab01d4", "visibility": "all"}, "actorId": "5591426b-bd98-48a0-98a7-8e1ebc646f3b", "eventId": "889fb778-341b-4fd0-af8a-9091f1d5d31d", "version": 1, "eventType": "album.created", "occurredAt": "2026-12-15T14:22:20.919Z"}	pending	0	\N	\N	2026-12-15 14:22:20.92	\N
2989de25-c35d-4fff-94db-b39f80792701	album.deleted	{"data": {"actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "albumId": "bd696943-69c2-4a49-878c-734710ab01d4"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "9eb41d7a-cc81-402d-b406-87d4399cb851", "version": 1, "eventType": "album.deleted", "occurredAt": "2026-12-15T14:22:20.934Z"}	pending	0	\N	\N	2026-12-15 14:22:20.934	\N
\.


--
-- Data for Name: photos; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.photos (id, album_id, caption, media_id, sort, created_at, deleted_at) FROM stdin;
9d94e02f-164a-44f2-a8ce-aa8900f393cb	13964267-c6f2-4d93-8190-48f615e177d3	出发前的合影	\N	1	2026-12-14 09:18:37.877	\N
bed66c16-213f-4e43-bde9-b431b94c8a4f	13964267-c6f2-4d93-8190-48f615e177d3	海边的傍晚	\N	2	2026-12-14 09:18:37.877	\N
64f1a545-f212-451d-9bb6-47b97c4df016	13964267-c6f2-4d93-8190-48f615e177d3	篝火旁的故事	\N	3	2026-12-14 09:18:37.877	\N
\.


--
-- Data for Name: points_adjustments; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.points_adjustments (id, user_id, points, reason, status, requested_by, reviewed_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: points_daily_counters; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.points_daily_counters (id, user_id, date, event_type, count, points) FROM stdin;
\.


--
-- Data for Name: points_ledger; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.points_ledger (id, user_id, event_type, event_id, points, rule_version, meta, created_at) FROM stdin;
\.


--
-- Data for Name: points_rules; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.points_rules (id, event_type, points, daily_cap, enabled, version, updated_at) FROM stdin;
bbe3be07-eecb-4a9b-bfa4-b390bee3b2e0	forum_post_published	10	30	t	1	2026-12-14 09:18:37.832
4e4cf29c-919b-46f7-bee3-828ef34d05bc	forum_comment_created	2	10	t	1	2026-12-14 09:18:37.838
025754a1-ff97-44fa-bb37-5f3f929852f5	qa_answer	5	20	t	1	2026-12-14 09:18:37.84
e1e1bf28-87f7-4d0a-9031-6e1ac2cf6abd	qa_answer_accepted	20	\N	t	1	2026-12-14 09:18:37.842
39e0c1d8-dfc8-4546-b830-3d0d3943620f	qa_question_created	2	10	t	1	2026-12-14 09:18:37.844
c345dea8-bcdc-443f-b39b-c29c00d4c0dc	card_sent	5	25	t	1	2026-12-14 09:18:37.845
138dbc73-435c-4477-94f4-3d562f06d0ff	card_received	3	\N	t	1	2026-12-14 09:18:37.847
260ae8a8-d739-4a71-8b7f-5ff517714bc7	activity_attended	15	30	t	1	2026-12-14 09:18:37.849
9367b564-2b92-4f0f-81ab-b660935b0125	poll_vote_cast	1	5	t	1	2026-12-14 09:18:37.851
247aaa46-1039-411b-abef-a12ecdcde8ab	game_completed	10	10	t	1	2026-12-14 09:18:37.852
910ef778-d71a-4330-a8af-fbc3631a9a31	manual_adjustment	0	\N	t	1	2026-12-14 09:18:37.854
\.


--
-- Data for Name: poll_options; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.poll_options (id, poll_id, text, sort, vote_count) FROM stdin;
5e74c10a-d8e4-435c-9538-51dd68cc2a7e	c7b3b3dd-fe27-450d-a3e2-4878b6256214	户外运动	1	0
cff69c19-d6e4-4801-b29d-b9f4c59e89e6	c7b3b3dd-fe27-450d-a3e2-4878b6256214	手作体验	2	0
9a287702-be02-4257-b779-6f52ca71afc0	c7b3b3dd-fe27-450d-a3e2-4878b6256214	City Walk	3	0
63334843-a5d9-4d53-a51d-eee0618aeaa1	c7b3b3dd-fe27-450d-a3e2-4878b6256214	主题聚餐	4	0
131f778d-008c-4fac-87c1-500767c19fa3	c6dd73ad-4516-478f-874c-7dd3394f8fc1	青岛	1	0
ef950e0e-c6a8-461b-a414-b995412c5a49	c6dd73ad-4516-478f-874c-7dd3394f8fc1	珠海	2	0
1c1e1c8c-d8fe-446b-839a-6f448fbdc1e8	c6dd73ad-4516-478f-874c-7dd3394f8fc1	成都	3	0
\.


--
-- Data for Name: poll_votes; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.poll_votes (id, poll_id, option_id, user_id, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: polls; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.polls (id, title, description, multi, kind, anonymous, allow_revote, end_at, status, author_id, closed_at, created_at, updated_at, deleted_at) FROM stdin;
c7b3b3dd-fe27-450d-a3e2-4878b6256214	你更喜欢哪种团建形式？	帮助我们把下一次相聚安排得更好。	f	poll	f	t	\N	published	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	2026-12-14 09:18:37.92	2026-12-14 09:18:37.92	\N
c6dd73ad-4516-478f-874c-7dd3394f8fc1	明年团建去哪里	\N	f	poll	f	t	2026-12-18 12:00:00	open	5b97b7aa-cd77-4b72-b11e-71296187b3cf	\N	2026-12-15 05:16:39.182	2026-12-15 05:16:39.182	\N
\.


--
-- Data for Name: questions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.questions (id, title, body, author_id, tags, solved, accepted_answer_id, view_count, answer_count, status, reject_reason, reviewed_at, accepted_at, last_answered_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: reactions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.reactions (id, target_type, target_id, user_id, kind, created_at) FROM stdin;
44ed30c0-716e-4e9a-9cdc-78ab00d966a4	forum_post	45678d9e-d33e-49c1-9f3e-b0bb8b89c1bc	5b97b7aa-cd77-4b72-b11e-71296187b3cf	like	2026-12-15 13:49:18.947
\.


--
-- Data for Name: resource_requests; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.resource_requests (id, resource_id, requester_id, status, message, confirmed_at, handled_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: resources; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.resources (id, title, kind, description, owner_id, status, want, media_id, completed_at, offline_at, created_at, updated_at, deleted_at) FROM stdin;
3ed27ec8-fae5-4ec0-9bce-c73b6553c3f4	显示器	give	27寸显示器，AOG牌子	5b97b7aa-cd77-4b72-b11e-71296187b3cf	available	\N	\N	\N	\N	2026-12-15 13:42:43.154	2026-12-15 13:42:43.154	\N
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.roles (id, code, name, permissions, version, created_at, updated_at) FROM stdin;
bd22980a-2244-48cc-9804-633baea983cd	employee	employee	["home.view", "home.ai.ask", "news.read", "albums.read", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke"]	1	2026-12-14 09:18:37.763	2026-12-14 09:18:37.763
c5a7c6a9-58e4-4352-9e84-7c0b1d5ef1f1	reviewer	reviewer	["home.view", "home.ai.ask", "news.read", "albums.read", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.audit.read", "forum.post.moderate", "qa.moderate", "kbars.moderate", "ceo.moderate", "albums.create", "albums.upload"]	1	2026-12-14 09:18:37.768	2026-12-14 09:18:37.768
0183f792-61b7-48f1-810b-b714d19da40c	admin	admin	["home.view", "home.ai.ask", "news.read", "albums.read", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.audit.read", "forum.post.moderate", "qa.moderate", "kbars.moderate", "ceo.moderate", "albums.create", "albums.upload", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.members.read", "admin.members.role.write", "admin.roles.read", "admin.roles.write", "admin.audit.read", "admin.settings.read", "admin.settings.write", "admin.home.write", "admin.care.write", "admin.honor.write", "admin.review.config.write", "home.view", "home.ai.ask", "home.config.read", "home.config.write", "news.read", "news.publish", "news.manage", "news.delete", "news.stats.read", "albums.read", "albums.create", "albums.upload", "albums.manage", "albums.delete", "videos.read", "videos.reserve", "videos.manage", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.moderate", "forum.post.delete.own", "forum.post.delete.any", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "qa.moderate", "docs.read", "docs.create", "docs.update", "docs.publish", "docs.delete", "docs.feedback.write", "search.read", "search.suggest", "search.admin.reindex", "notifications.read", "notifications.preference.write", "notifications.admin.replay", "cards.read", "cards.issue", "cards.redeem", "cards.manage", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "care.manage", "honor.read", "honor.vote", "honor.manage", "festival.read", "festival.claim", "festival.blessing.create", "festival.manage", "files.upload", "ai.ask", "points.read", "clubs.read", "clubs.join", "clubs.manage", "clubs.activity.manage", "clubs.roster.read", "clubs.roster.export", "clubs.checkin", "polls.read", "polls.create", "polls.vote", "polls.manage", "polls.close", "polls.results.read", "points.ledger.read.self", "points.ranking.read", "points.manage", "points.adjust", "ai.history.read", "ai.feedback.write", "ai.admin.corpus.read", "ai.admin.corpus.reindex", "ai.admin.eval", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "kbars.moderate", "ceo.read", "resources.read", "resources.create", "resources.request", "resources.manage", "game.read", "game.play", "game.manage", "apps.read", "apps.manage"]	1	2026-12-14 09:18:37.77	2026-12-14 09:18:37.77
e645f9ac-c50a-4c8f-aeea-4b99d83b57dd	ceo	ceo	["home.view", "home.ai.ask", "news.read", "albums.read", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "ceo.read", "ceo.reply", "ceo.moderate", "albums.create", "albums.upload"]	1	2026-12-14 09:18:37.772	2026-12-14 09:18:37.772
\.


--
-- Data for Name: search_queries; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.search_queries (id, query_hash, query_length, type, result_count, created_at) FROM stdin;
e90338fb-6f27-49a6-955c-8dccd63cd8fa	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:22:19.929
5995e856-df0d-4736-a2ac-2f80118fe956	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:23:11.48
db045729-531b-46c8-b0b6-174affd56fb5	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:24:09.021
4375ea8a-88d0-4075-bf09-c9aebfe5a010	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:26:27.57
6f249455-e3af-4d75-be73-b81cbaf11b31	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:34:31.719
3bec9eff-25b6-4bcc-9a87-bfa1877e7980	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:37:57.814
4f5f545d-ddb7-4757-a384-7dc011e6d639	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:39:46.118
253b1ae0-6cfd-4507-ae2c-f246561e36b4	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 09:44:12.785
725799ae-f469-4941-baac-f02fe02fcc23	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 14:39:51.441
b1e3fa8a-70cb-476e-b67b-4e791df0808c	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-14 15:05:04.431
7c3a8806-5ca8-4ddc-992f-c8b9290af3e1	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-15 13:17:05.406
05b6666d-6fd2-4740-9eee-a11ce77cb041	83e8d2d820de12fc013a41c587b36f20264235efd53833888db32a601c900438	2	all	2	2026-12-15 13:49:30.452
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.sessions (id, user_id, refresh_token_hash, family_id, expires_at, ip, ua, revoked_at, replaced_by, last_used_at, created_at) FROM stdin;
3ca9b062-0e63-4a2e-8dfb-3d0c3a44e3af	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2d8b4db769083ba75b4b61495b5ce4414c028519f16181f53057904ee57375dc	add0bbec-b8df-437f-a977-4f57e055f6bc	2026-12-21 09:20:42.786	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:20:42.786	2026-12-14 09:20:42.786
16c0fd9e-5c54-4bcb-b65b-2b2892606f7f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7bcfa0bf132eeefd999d1f407d42cd297ca381e9de93daf7852411ee2aa85a57	05f14f19-2907-4c54-b8a1-597ae610c7f7	2026-12-21 09:20:49.874	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:20:49.874	2026-12-14 09:20:49.875
4d582518-c489-4d2d-89b4-60017cc2f7eb	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7ea9e86a800198708e7be39eb87be3462328d16531ecf49c2cff86506c25bed6	d0fd818d-a816-4b65-99a9-873e7c789717	2026-12-21 09:22:19.721	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:22:19.721	2026-12-14 09:22:19.722
78345f64-4abd-4e6f-b455-c38d85469ac7	5b97b7aa-cd77-4b72-b11e-71296187b3cf	908293f601f9faa2ac9d6c9f3578e1d8f01867464c1d555df8555e675741fe8e	14ce0f97-7eb6-48ca-b970-0c4445db5dbd	2026-12-21 09:23:11.346	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:23:11.346	2026-12-14 09:23:11.347
afafb8fb-6cac-4de6-9517-cb5e48607c54	5b97b7aa-cd77-4b72-b11e-71296187b3cf	23ed36e6de59310f88a3b140f65308b68a44b8d28dd1330e03829e708ddeb5b0	b2d70e46-0609-42f1-afb5-4b90aba5a59b	2026-12-21 09:24:08.794	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:24:08.794	2026-12-14 09:24:08.795
d2f29012-8dda-4ae2-94b1-c2defd1fe597	5b97b7aa-cd77-4b72-b11e-71296187b3cf	5463ea1c431e3f317d277687b614a8bcacb382dd4e391e2c62262ca70352b82a	f99c35b0-d99d-4e25-9968-5b5f9dfdbd37	2026-12-21 09:26:27.329	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:26:27.329	2026-12-14 09:26:27.33
673e1f45-4b27-4019-984f-9236f4b64417	5b97b7aa-cd77-4b72-b11e-71296187b3cf	37c98698c8e5b7d10c9b289e9c16d441c77d5117741b59447cd43d52465b45b3	1228b216-59fe-4f09-9f32-0913a5d4f8fe	2026-12-21 09:29:12.669	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:29:12.669	2026-12-14 09:29:12.671
fac27bf0-4090-4137-abf8-1e5ca0f5f062	5b97b7aa-cd77-4b72-b11e-71296187b3cf	930c3d71ae8f6d5df982910a45b4cbc888adfe14860ab2020aee2e76a5e4b923	3506a99e-4803-4210-afc7-aa0293732016	2026-12-21 09:34:31.418	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:34:31.418	2026-12-14 09:34:31.419
7aecbb9d-b774-4090-a78e-149305c8bce4	5b97b7aa-cd77-4b72-b11e-71296187b3cf	ad9f5673c5b302cc9210f449f4fc4a0c74da10de1d4dee591c26a62baa9bec65	ed4922af-ac4b-4480-af87-09c6a40bc38a	2026-12-21 09:37:38.282	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:37:38.282	2026-12-14 09:37:38.283
f0ff3fae-b50e-44a9-b105-45a88891bd9b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	19e866cf5a7cff5a4f99ce4a3e40c30edf9f23159d4ed51d67e9825402794c35	ec7977fb-f8a9-4450-93ab-4287d8fd66db	2026-12-21 09:37:44.548	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:37:44.548	2026-12-14 09:37:44.549
e2b51503-281f-4d4c-9c33-f8edcb0ba121	485ccab6-382e-47b7-8673-3bbe1fec9f2a	33b353c05507b8d13332ded6a6295f91a51c42db105d403388f5aab5e189a248	e8d69ddf-cb50-470f-9c33-622f49defe4f	2026-12-21 09:37:51.461	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:37:51.461	2026-12-14 09:37:51.461
d38044ae-9f0f-435c-97a9-8836629b155f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	d4b53a1ef2bd59a821c2d930705e33236367659022e0de7efd508605ac7548ea	77716fd4-ebe5-4224-88e8-06fc64e0cbf8	2026-12-21 09:37:57.704	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:37:57.704	2026-12-14 09:37:57.704
73e85884-4dd4-452f-a7c1-208d77cd0476	5b97b7aa-cd77-4b72-b11e-71296187b3cf	b46078caba2c4039103596461c0e6bdf71e66f8d83d0d29e0fae9010c87e76c9	e84fb9b3-b95e-45ec-9b36-356c5d7b9e87	2026-12-21 09:39:45.905	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:39:45.905	2026-12-14 09:39:45.907
65f480a9-06ac-4f7c-93b4-7f7041ec7569	5b97b7aa-cd77-4b72-b11e-71296187b3cf	16b4d80b0dcc49e0e109dd6859aceb25234e71a4ab926363f15acb9eea5115c6	73911873-914d-4514-904f-b8e6ca3e3db2	2026-12-21 09:40:52.472	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:40:52.472	2026-12-14 09:40:52.473
dccb53dc-5bc4-4370-ac9b-f587f631982b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	b2cb088332aeaf02e1bffe7d338fd96677ddf68e08ecca0f4f9c59c8b19203e4	14f65b2b-6e60-4088-af58-fdae7e86b452	2026-12-21 09:40:58.476	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:40:58.476	2026-12-14 09:40:58.477
2f4256d1-24d2-4f68-89f4-f30a51382fd8	5b97b7aa-cd77-4b72-b11e-71296187b3cf	638a7d22cdcbe92e788173ee117ae4087adae333343a940383b96f39bd0b6046	11bd6cfb-3cb7-46f7-9e58-0aafc0bc77f1	2026-12-21 09:41:08.099	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:41:08.099	2026-12-14 09:41:08.1
c7080453-b805-455a-aef2-cdb140a6983a	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7c2266e61de0694f21b4f065c056a9efd0bd0cbf72fbd37ae236fc8d94a5c502	f47c2f68-de0e-4a0e-8291-3a8142c142ca	2026-12-21 09:42:02.399	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:42:02.399	2026-12-14 09:42:02.4
7dc1f161-943b-4481-a815-e9111b2efcf9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	78560de5ecc397d800b49afd22a27e8ded25f70ba7eb6d7c77796e83e67ba929	ce88e25b-07fd-4b8a-8baf-61dde1caeba4	2026-12-21 09:42:19.776	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:42:19.776	2026-12-14 09:42:19.776
b84c7128-939f-426b-9258-7d8127deea86	5b97b7aa-cd77-4b72-b11e-71296187b3cf	cb772a91c9fbddd8ff1682b26f001961203cf72cd86383258da27e87ca386154	be134c00-66c4-446d-9484-2525f4afee8a	2026-12-21 09:43:20.679	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:43:20.679	2026-12-14 09:43:20.68
b74038dd-7340-47e7-90fe-714055604e23	5b97b7aa-cd77-4b72-b11e-71296187b3cf	f23881ee71de0b230f7307367216d691b8bc8cf18d104c04ec739a182696ae2d	24f99aac-801a-4558-b313-00e825e8c278	2026-12-21 09:44:12.69	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:44:12.69	2026-12-14 09:44:12.691
af1cc9b2-9656-4f84-a745-b003a1048bbe	5b97b7aa-cd77-4b72-b11e-71296187b3cf	00885460ed3a2e29849168ef7ebc64c50484811c4c6a193e334cb13e5cd38a5f	6f25f2fe-7b30-4e77-ba64-c7c34e087239	2026-12-21 09:45:46.626	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 09:45:46.626	2026-12-14 09:45:46.628
2b4b2f6e-7b99-46a0-93c7-4a55e759e442	5b97b7aa-cd77-4b72-b11e-71296187b3cf	73715798a7e5388d8504f97b869f59c1b7f19615b0c2fc64a0d4630dc59a5c2e	066b2d91-ac14-449e-b120-70bf48e6fc05	2026-12-21 09:47:52.833	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-14 10:06:42.716	708c46b6-bfcb-4acf-bc92-0b23b418f875	2026-12-14 10:06:42.716	2026-12-14 09:47:52.834
71974af1-d838-4311-80b2-90b0284f820e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7945933eceb97d881d8238fe745283063fbed426dbab12e8f381425eae8a085e	320c83b4-d1ed-44ea-8e82-cdb64ba74817	2026-12-21 14:39:51.165	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:39:51.165	2026-12-14 14:39:51.167
f0e404a2-99ca-4e81-892a-eb5d76269c73	5b97b7aa-cd77-4b72-b11e-71296187b3cf	04762aa388ea404beda046cdab89cf3f10cb9194c0787b01728aed5182feb081	655778cf-e58f-4925-83a8-c794157a02cc	2026-12-21 14:40:01.371	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:01.371	2026-12-14 14:40:01.373
f1fc3661-73b2-4ea3-8034-2c87340fee95	dc264dee-bdd7-4a72-951c-d38bd10562b5	2c32b65b36dec9ada310a51f0861726c5ca0fabf5766bf250a9bef530f5c732a	11891c98-3ac8-4ff1-8dbd-4120771bded2	2026-12-21 14:40:01.455	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:01.455	2026-12-14 14:40:01.457
f2b70f52-fe3e-46fd-a01e-ff6d78c31796	5b97b7aa-cd77-4b72-b11e-71296187b3cf	6961d57472050331e74bc436610c8ff5965a5084d634e637b8f061dd18c44146	339adfeb-7d54-4bb8-aaef-2841ed879462	2026-12-21 14:40:18.517	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:18.517	2026-12-14 14:40:18.518
9573f154-f38b-4cb6-807c-cd02d8f325ca	5b97b7aa-cd77-4b72-b11e-71296187b3cf	ddf009f8681256b7779e3c81d19542727240ee737d6e1516154195cdf16043cb	19795ff7-d69c-49b8-b3a4-d344c9ad0e8a	2026-12-21 14:40:28.262	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:28.262	2026-12-14 14:40:28.263
d38ebacc-d830-4853-8863-9f91a7dd6125	dc264dee-bdd7-4a72-951c-d38bd10562b5	cd46719f81bc36b772622632c5b8a28c02487acf3ec9487d985d9a5cd91f1715	a180433e-05da-402f-bdc5-1808720d1623	2026-12-21 14:40:50.395	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:50.395	2026-12-14 14:40:50.396
c6020c90-e42a-4b2b-8da9-4abe04a2555c	dc264dee-bdd7-4a72-951c-d38bd10562b5	6cc48b73acf6a0022ee356be2b6237db4069f66033f3bdca3322f985039f533b	04af8a69-e24f-40a4-b57e-23910a561d88	2026-12-21 14:40:56.731	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:56.731	2026-12-14 14:40:56.732
9964ed4f-c56d-4fa2-9bae-39dd4ae5de98	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c4c7191de670466e4bd34caddab17ac6acbb53cd90900eaec9dbb5bdce4fbbb5	b877d73f-c24e-4e25-8b1c-0e6b2b41057e	2026-12-21 14:40:56.792	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 14:40:56.792	2026-12-14 14:40:56.793
718f8204-ffc7-4428-9fc6-b97b1db136e0	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7a132f5b502c87cd0aeaf2cffd8eb46a03647dc52d9450cb4f70acb2b798f392	066b2d91-ac14-449e-b120-70bf48e6fc05	2026-12-21 14:56:43.582	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	\N	\N	2026-12-14 14:56:43.582	2026-12-14 14:56:43.583
708c46b6-bfcb-4acf-bc92-0b23b418f875	5b97b7aa-cd77-4b72-b11e-71296187b3cf	4c8e3f4800b886ba6af30d7c780437294b6a72c040c13cf5a94ba5d02e5dc580	066b2d91-ac14-449e-b120-70bf48e6fc05	2026-12-21 10:06:42.711	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-14 14:56:43.593	718f8204-ffc7-4428-9fc6-b97b1db136e0	2026-12-14 14:56:43.593	2026-12-14 10:06:42.713
4dd37516-50b8-4198-8b83-964609464c1f	5b97b7aa-cd77-4b72-b11e-71296187b3cf	ea8719d9cda42f0f26676ccf914ed6a664739daf37d5b41608a960bdf11316b4	1d8becbb-8715-4838-ada9-69d452053773	2026-12-21 15:04:41.528	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 15:04:41.528	2026-12-14 15:04:41.529
4d6372b3-e9bf-4337-9e86-d6b59773970d	5b97b7aa-cd77-4b72-b11e-71296187b3cf	f1fd63c367166ee20c4aa49c8fbb6311c83a02ae63e26e93e3f2a3ea4e44edbf	84ef9b1d-66fb-4c63-9c02-b144ecee18f2	2026-12-21 15:04:46.992	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 15:04:46.992	2026-12-14 15:04:46.993
e248c9d7-8ac7-47b1-bf22-58fb8ea6a4c0	5b97b7aa-cd77-4b72-b11e-71296187b3cf	662d01d8e7e6e522544f9702a0e4e42950d6026b2ef3c5130be483fc4eb92812	bda340a6-4557-4949-9eac-4fcebb5777a5	2026-12-21 15:04:50.903	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 15:04:50.903	2026-12-14 15:04:50.904
4f01dc03-9e5a-4962-a7e7-5ce36954bc72	5b97b7aa-cd77-4b72-b11e-71296187b3cf	888cd639f1791a54518398a632586ef01922d80441544d2c1e89a9374c4bf17b	8bf3ce48-36fd-474f-afa7-e750dc50c101	2026-12-21 15:05:04.247	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 15:05:04.247	2026-12-14 15:05:04.248
4cd2aed9-00d8-4c76-8478-4f9eeb785190	5b97b7aa-cd77-4b72-b11e-71296187b3cf	17a026b9c9f1ec65de9e51abdeb4b9f5636a8c208dbe678c7178ac0caac66251	b4faa15b-936f-412d-ae65-66e858b381ca	2026-12-21 15:05:12.148	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-14 15:05:12.148	2026-12-14 15:05:12.149
42d84430-a787-40bf-b22f-51637737e481	5b97b7aa-cd77-4b72-b11e-71296187b3cf	469000aed07c661c33c9fb61866660b099ae554d8244a0491d30b884bb33e680	459a731b-6c14-4ec8-b0a1-ec874773afe7	2026-12-22 05:11:17.131	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 05:11:17.131	2026-12-15 05:11:17.133
95d9da28-ced5-4d93-b8bc-e790f8a8138a	5b97b7aa-cd77-4b72-b11e-71296187b3cf	849f7a75eeb7069d7d7bb9d949a40ef57ce4275dfee4a24044a4105b24e908a8	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-21 15:08:33.261	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 05:15:26.284	ea1441e1-195d-41b8-b7ea-f6a2e67fb5c4	2026-12-15 05:15:26.284	2026-12-14 15:08:33.263
ea1441e1-195d-41b8-b7ea-f6a2e67fb5c4	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c9177b40d3e08ad96d1bbd4fe804fd9382dab4ef9d1fd8f8a635a9179c978704	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 05:15:26.28	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 05:44:15.798	05bff529-9b2b-4fd8-92ba-2766d22a2ac7	2026-12-15 05:44:15.798	2026-12-15 05:15:26.281
05bff529-9b2b-4fd8-92ba-2766d22a2ac7	5b97b7aa-cd77-4b72-b11e-71296187b3cf	a57d596d1a51fc1969627a10c3173c5cb27f04db7d646e6b429ab73149f3442f	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 05:44:15.793	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 06:10:33.79	bf3ce1bc-826a-43c9-b9a7-0efc9dbb5192	2026-12-15 06:10:33.79	2026-12-15 05:44:15.794
d5ed14e8-c30b-4751-9c13-d28c8fc1c02d	5b97b7aa-cd77-4b72-b11e-71296187b3cf	9b3814c09112533b22bbf03260f3c2966d8168cfadd0c832772dc7955d535127	9dbfbcac-e25d-4992-a7ea-75696f5b75c7	2026-12-22 06:30:42.33	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 06:30:42.33	2026-12-15 06:30:42.331
8006aaa9-2b71-4d44-a47f-c9f1681362d6	5b97b7aa-cd77-4b72-b11e-71296187b3cf	a44416f9a54019bfff8f2d576aebe3c1e126258773d53277c7638840afabc4fb	84fd5121-cd4a-4e0a-8fe2-0b518841defd	2026-12-22 06:33:02.325	127.0.0.1	curl/8.23.0	\N	\N	2026-12-15 06:33:02.325	2026-12-15 06:33:02.326
bf3ce1bc-826a-43c9-b9a7-0efc9dbb5192	5b97b7aa-cd77-4b72-b11e-71296187b3cf	532208dcc8eb8b44beffc2bb006fb5ab644f903d68b798d1d61dedd3096a1c97	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 06:10:33.785	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 06:33:50.971	cab72903-199a-4dcd-88f1-667cff3d394b	2026-12-15 06:33:50.971	2026-12-15 06:10:33.786
c263b586-002a-4389-9b59-387c80281412	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c548908315fff9506991e022cd5e6254c2cb553e2d16d1fbdee2783350ff71f1	cb44fab6-332c-4a2e-940b-3dfcf3ca764c	2026-12-22 06:33:14.481	127.0.0.1	curl/8.23.0	\N	\N	2026-12-15 06:33:14.481	2026-12-15 06:33:14.482
cab72903-199a-4dcd-88f1-667cff3d394b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	36402d8be9fa3e198fe270c15a21f9b9fc6b1ce2a3915ab52d1819739c8d1000	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 06:33:50.966	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 06:56:24.96	4b104142-965a-4c97-bdda-a691aeded8ed	2026-12-15 06:56:24.96	2026-12-15 06:33:50.967
b8e44642-907e-484f-80c4-e7951ae44267	5b97b7aa-cd77-4b72-b11e-71296187b3cf	cdf3b6b02c169afb21e87298eb087d656e602dc0d9e4c8e63d91aa783b1ba985	5c715dbf-22cc-4c34-95d3-a0020760f3d6	2026-12-22 06:58:43.789	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 06:58:43.789	2026-12-15 06:58:43.791
77d1e1c2-65ef-4459-abc0-55a9baec32b2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	d9272f8c6ac76a02f31561baa6b1e98b8835a8ce2dc62e54594e323b439d09cc	a427741e-ef30-4e2c-9823-b89fae79662a	2026-12-22 06:59:07.654	127.0.0.1	curl/8.23.0	\N	\N	2026-12-15 06:59:07.654	2026-12-15 06:59:07.656
4b104142-965a-4c97-bdda-a691aeded8ed	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c0e7c96db8d5cf9a52ee45c32da03582964eead8bbc1a07e5851227016f2dce4	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 06:56:24.953	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 07:20:38.854	0c9a5252-396b-4337-a81f-8677091d4585	2026-12-15 07:20:38.854	2026-12-15 06:56:24.954
0c9a5252-396b-4337-a81f-8677091d4585	5b97b7aa-cd77-4b72-b11e-71296187b3cf	3ddd151ffa40c642cadb2eef12ab15a7403164657e862f7449e37a7cef909e25	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 07:20:38.848	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 07:38:30.092	b33d24e3-9978-404e-8f18-f0784ad7acbd	2026-12-15 07:38:30.092	2026-12-15 07:20:38.849
b33d24e3-9978-404e-8f18-f0784ad7acbd	5b97b7aa-cd77-4b72-b11e-71296187b3cf	a751f401bd4e11d6720aeaee0f3d2eacf0aee11dfb30ef633e42af261071f115	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 07:38:30.087	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 07:57:51.489	a405b02b-d089-447f-9d29-10bf612f9d3b	2026-12-15 07:57:51.489	2026-12-15 07:38:30.088
a405b02b-d089-447f-9d29-10bf612f9d3b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	e9538b7b72c324bb013a98c875fddfc76f5a9051a9da6212c7ac177d00082158	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 07:57:51.484	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 08:13:07.199	ac422d56-62d9-4f9c-b030-638ef642271b	2026-12-15 08:13:07.199	2026-12-15 07:57:51.486
59f03251-4831-4082-a313-01f3c8f23252	5b97b7aa-cd77-4b72-b11e-71296187b3cf	b367a3ad624d8588a80bf6ba24e4eb120be6b6f754db2f088e8fd3bcc4b3608a	f36707bd-d276-4a90-89cc-5ca18cc8eae9	2026-12-22 08:16:13.595	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 08:16:13.595	2026-12-15 08:16:13.596
750ddc06-f9a4-4c22-9eb4-0ff6ad3df71e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	1fb634b9950564bec9991858d488a3b13a1f69c24f59dc714d7c9bb96dd73247	4225fde9-29a3-4e65-9197-648a17c06149	2026-12-22 08:16:28.669	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 08:16:28.669	2026-12-15 08:16:28.67
c1b1bb99-13f3-4866-9935-7d9609a85868	5b97b7aa-cd77-4b72-b11e-71296187b3cf	0fdac644b4a9fa19f657c771aadda12881c867621b5ce7c3e93f1448dcb486b0	91481206-cc8e-4e18-936d-26f4a532e3aa	2026-12-22 13:17:05.16	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 13:17:05.16	2026-12-15 13:17:05.173
ac422d56-62d9-4f9c-b030-638ef642271b	5b97b7aa-cd77-4b72-b11e-71296187b3cf	f273fc292c27557705f4057564d25a3629b691fb65eb871a7720ad6c42ca6f38	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 08:13:07.196	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	2026-12-15 13:21:09.34	5c158e7f-26e8-46d1-9957-bcbd19e58202	2026-12-15 13:21:09.34	2026-12-15 08:13:07.197
afee4ff4-9c57-45ed-b564-0f3c4d39ebfc	5b97b7aa-cd77-4b72-b11e-71296187b3cf	88aa6675ed6a204aae10196b9d50f7903c9f133c660e11d6c7ebfa95d7065add	60b6fc7c-b626-4bc9-94f0-587bd13d3165	2026-12-22 13:30:18.03	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 13:30:18.03	2026-12-15 13:30:18.034
d4eea967-1fe2-4cb2-8193-2a7bc096cf72	5b97b7aa-cd77-4b72-b11e-71296187b3cf	1493cac19efc9bdafb298b10b69c2e0251edde3fd9cc3cef98f7d8597c270578	b84c01f8-6f91-45a9-b17e-d054977d0375	2026-12-22 13:30:33.116	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 13:30:33.116	2026-12-15 13:30:33.12
5c158e7f-26e8-46d1-9957-bcbd19e58202	5b97b7aa-cd77-4b72-b11e-71296187b3cf	3acc44fdef9dfddf8de8cae03dd725afb67be9cc07e45941d4b879ebe8b74428	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 13:21:09.333	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	2026-12-15 13:40:32.756	4dbb372e-4cd2-4403-90f8-da72334eafb9	2026-12-15 13:40:32.756	2026-12-15 13:21:09.334
4dbb372e-4cd2-4403-90f8-da72334eafb9	5b97b7aa-cd77-4b72-b11e-71296187b3cf	6fef5b46e2d913a22b3a7535866b46f5a77f8121f16561fc4a4909bd0a390963	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-22 13:40:32.75	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	2026-12-15 13:43:56.9	\N	2026-12-15 13:40:32.75	2026-12-15 13:40:32.751
d343fefc-9526-46ba-9c87-47e24aaeaef2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	82efa4fe64dca0c55ac50ccf6f56505b632f667ec5ab8a0c6f1ba8227e499b57	5667895a-6ce7-4a73-9c78-eb2e972c7b0e	2026-12-22 13:48:01.829	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:01.829	2026-12-15 13:48:01.839
3f3bf4a3-52d5-4d56-9f76-717e9e16d384	485ccab6-382e-47b7-8673-3bbe1fec9f2a	4617950e9f0dc2ae8f59048e7348344b303831721bc586653e5173e8a5ba4554	c977d94b-730a-4dd8-8938-a43034ecdf2d	2026-12-22 13:48:01.868	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:01.868	2026-12-15 13:48:01.877
bd953aae-d7f4-41a9-b315-c62594523d2f	dc264dee-bdd7-4a72-951c-d38bd10562b5	586d981b088ba95a4744f6c86bb30d8a4f4f5a7e5e57100a1c319a28dee14712	8b8c82dd-c47f-4b74-af3c-a54dbb3f5e5a	2026-12-22 13:48:01.894	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:01.894	2026-12-15 13:48:01.903
8b85d1f2-70cd-4f45-aa9c-27a2b72c3d1d	5591426b-bd98-48a0-98a7-8e1ebc646f3b	65a52765145602b0f71e830cde95268985d273c73d44b4770df5f26bf1ea3d99	6e2e496b-205a-426e-b989-b40e5d3a1c02	2026-12-22 13:48:01.932	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:01.932	2026-12-15 13:48:01.941
334beb6c-5c56-4aae-bd6d-ebae79f2c9f2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	7e4355d3da53202a424edee378b279f61e80be5658197efab32885f2e7524c68	344aa5b7-94c1-4e80-b8ab-157630bb817c	2026-12-22 13:48:01.968	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:01.968	2026-12-15 13:48:01.977
ffd765b0-7637-4241-8247-e2c524da84b3	dc264dee-bdd7-4a72-951c-d38bd10562b5	b2bf8f03662ebe413cfe2173e3291524bd6858c390a563cdf79528afa7b440a2	675ce314-14ad-4cbd-9017-c19ab032cff6	2026-12-22 13:48:06.48	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:48:06.48	2026-12-15 13:48:06.489
0aa4ea05-76d9-498c-902a-a5e97aa38b14	5b97b7aa-cd77-4b72-b11e-71296187b3cf	122160af80706419485a2fac846812804547f8ab7e11c49904067ea0491fb7ce	98ce796d-d05f-4630-b075-66fa977029b7	2026-12-22 13:49:05.644	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:05.644	2026-12-15 13:49:05.648
b3d84eeb-1659-4dc9-9597-5f9eff2f411d	485ccab6-382e-47b7-8673-3bbe1fec9f2a	72a590987068a591481e3eaf9344c99efbe89ca1c20e6290d7e4117f90c5a6d3	4c0ca232-0a1a-4cc1-8b1a-c6a92a3ef269	2026-12-22 13:49:05.677	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:05.677	2026-12-15 13:49:05.681
0d66afd4-3707-4838-a393-2992afd6cfaf	dc264dee-bdd7-4a72-951c-d38bd10562b5	78de1fd7cf6521e5c86ac01c9911063da746f10a4829d47e4504c2bbd7f7442d	dcdab990-33da-4b9a-aaf8-ef9c1c39654a	2026-12-22 13:49:05.718	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:05.718	2026-12-15 13:49:05.722
9b57fef7-0bfb-47ba-ad8d-e3ee31b920b4	5591426b-bd98-48a0-98a7-8e1ebc646f3b	f15dc73a350aa6224b5f2c4b087cb274d1c702482ed6ad1fabb3e003899af6df	6f495e8d-9b73-45ae-b64e-e9a9352f2b25	2026-12-22 13:49:05.766	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:05.766	2026-12-15 13:49:05.77
aa50969a-626f-48b9-889c-e0770f2d93fd	5b97b7aa-cd77-4b72-b11e-71296187b3cf	0756428fedf3a851e88bf3b230761c2699fd63166a210648a7b32a53480c774c	22079d66-cb22-4002-b198-1eddba4f45b9	2026-12-22 13:49:15.905	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:15.905	2026-12-15 13:49:15.909
b667060f-cfc6-473a-80a4-f34b85cdd83c	485ccab6-382e-47b7-8673-3bbe1fec9f2a	13d6f91cb49550c304a7e320ab52256dfc8e05be84d9172a5a8807705af9d0d9	4d006f29-e8cd-4c1d-8b8e-b8c6c5e5bcce	2026-12-22 13:49:15.946	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:15.946	2026-12-15 13:49:15.95
379ce716-d020-4c91-9f22-04ee5ad36e34	dc264dee-bdd7-4a72-951c-d38bd10562b5	e7a3e172d2ac26fc76e77d61d3d35b70d46f44380775c8ad05c6cd30539081b3	9dfe7f4b-85f1-42cc-a12f-fe26eb1ff4e3	2026-12-22 13:49:15.972	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:15.972	2026-12-15 13:49:15.976
c4d8d85c-4817-4307-9327-73f3e0316a6a	5591426b-bd98-48a0-98a7-8e1ebc646f3b	5857d363a8e43a2efc561103b3250d0e86bb9514be688f87d2cc612f7cc25535	3a17eac3-95df-44ca-9b38-cdafbba1ab08	2026-12-22 13:49:15.992	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:15.992	2026-12-15 13:49:15.996
67ee1df3-1b59-4a46-9a0f-f0031af374f1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	72ee421f0db852efa8bec3a20a1dbddde1c33ac97e5f06a22690edf6cfa72661	dc9dc65e-d1f3-4ce6-8607-2c3521c24a48	2026-12-22 13:49:22.973	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:22.973	2026-12-15 13:49:22.976
db206cdc-fdc1-4401-8bbf-85b7a2c503ea	dc264dee-bdd7-4a72-951c-d38bd10562b5	290fde353139fd726839e1ad1758728df4424116005d947a4197ca8c509d1e5d	e92d5549-bf06-48fc-b3cb-f77e9ac57ebe	2026-12-22 13:49:22.993	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:49:22.993	2026-12-15 13:49:22.997
9a8f9f4d-606f-48f1-8226-3c6fa0019f97	5b97b7aa-cd77-4b72-b11e-71296187b3cf	3d604542f0030f811ddd10e7364cfe76e5bcaa0455e7372c0b34044b567952c0	2405e734-ad9d-49fc-8867-f5a31d69c964	2026-12-22 13:49:30.32	127.0.0.1	Mozilla/5.0 (Windows NT; Windows NT 10.0; zh-CN) WindowsPowerShell/5.1.26100.10248	\N	\N	2026-12-15 13:49:30.32	2026-12-15 13:49:30.324
abb1a616-aa48-4f11-9f1a-f4e8d10326dc	5591426b-bd98-48a0-98a7-8e1ebc646f3b	9148e6375e72631893bd49abf0ce653440bd5e1afc33d206f38d567f0d4ede0e	5b806ca1-c8da-4829-a558-69386ba4ef04	2026-12-22 13:53:37.883	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:37.883	2026-12-15 13:53:37.891
195f5a63-5474-43ae-846b-e6a40e3e3935	485ccab6-382e-47b7-8673-3bbe1fec9f2a	ee2611e7b80fbfff93d4ccebe96d205f008a438e1817396867c0d247a5276fc5	b54150e4-c15e-44f0-b0a3-f5e4adfaf766	2026-12-22 13:53:37.959	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:37.959	2026-12-15 13:53:37.966
909f25a7-f9e7-42dd-b48b-749ec1fa648d	dc264dee-bdd7-4a72-951c-d38bd10562b5	68db3fe77648f012122e45077246bf8952358c52449b2c1f52f149cbc08b7c44	57328996-8734-417b-98cf-079ca983a89b	2026-12-22 13:53:38.015	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.015	2026-12-15 13:53:38.022
764785a8-2f00-49e3-8699-d9ba37fd2a97	a629dcb2-87ba-423b-89b3-998a91a9b240	7ecd51f2f82f9a1a76c81d59b8c1973eb2ab44404bf15dfb8d0a96c7593f08db	8f7c635b-6b5d-4a2c-93ad-d4894cf1d748	2026-12-22 13:53:38.068	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.068	2026-12-15 13:53:38.076
32143ae6-e84a-4df4-aade-ba24e5c16f1a	e9f29757-2a55-4666-ae25-9c523b173fe7	585f555130b7b813070dccec0333efc8d1cacb95110a9fbbfd11aa1c992accff	58269b57-b843-4809-b26a-607227bb50de	2026-12-22 13:53:38.187	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.187	2026-12-15 13:53:38.195
f113bea0-b129-4753-b19a-3d94ff4eea4d	8bcf9494-638e-4a30-a6b5-9746da46f2ac	1f30330461ebb01023792ca3835c1fcd431c437dce704bfa55ac39ea13455e68	2e28d0f7-45d7-4e29-9acb-ca0617b91fae	2026-12-22 13:53:38.245	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.245	2026-12-15 13:53:38.253
a6469714-a63d-4aaf-881d-923aac314d46	d26286d5-0323-4712-a451-f730e48308cd	2c340654f7dfab7ed21d5fa45e3ddfc30135084276e45632823cfae9c9e9728e	d479cb3d-f1ef-42be-879c-5c41367b6cfe	2026-12-22 13:53:38.317	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.317	2026-12-15 13:53:38.325
6176d4e4-7195-4a28-b827-988058bd547e	5b97b7aa-cd77-4b72-b11e-71296187b3cf	14258a32f705c605778110307c68da15801726e49195e4bdff5602b8dcc2b5bd	54b23e44-817b-4992-98e4-8431bd1b9162	2026-12-22 13:53:38.378	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 13:53:38.378	2026-12-15 13:53:38.385
8c7e44b8-033a-4a80-93c0-2450694282f7	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c2b432097f208708bc77b9527e8703a8d6c6accb2fe5a1d1354f0d50e2735677	c82de148-9aae-4868-ac7c-273ea0e872ac	2026-12-22 13:48:12.851	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	2026-12-15 14:03:27.185	3c62f1bd-13c6-4a50-acf7-4f749027b315	2026-12-15 14:03:27.185	2026-12-15 13:48:12.86
3c62f1bd-13c6-4a50-acf7-4f749027b315	5b97b7aa-cd77-4b72-b11e-71296187b3cf	c8f05031af91bb3a8543c52255794d15f2c80c7e90317dffab117908db19cffc	c82de148-9aae-4868-ac7c-273ea0e872ac	2026-12-22 14:03:27.18	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	2026-12-15 14:18:02.167	\N	2026-12-15 14:03:27.18	2026-12-15 14:03:27.181
c6cb2c6c-75a8-4728-af96-e4a894f9e1db	485ccab6-382e-47b7-8673-3bbe1fec9f2a	7a22bfb8106197b7e69e7b854c62e0a3dc54475fddada4ca0e6babe090e74f43	8ed6097f-c289-45ba-b76f-ffba857b6353	2026-12-22 14:18:41.435	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0	\N	\N	2026-12-15 14:18:41.435	2026-12-15 14:18:41.436
4bce0f4f-bcac-4d99-bce9-030529287203	5b97b7aa-cd77-4b72-b11e-71296187b3cf	ee21d3e94c97c5e89d796cef9b8f8272162d71b00162cf3de23cceaa5eedf101	7af9c2af-7ff9-410e-a7f4-6f7ec448cd7c	2026-12-22 14:22:20.62	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 14:22:20.62	2026-12-15 14:22:20.621
f6e776d9-33b4-4974-adcb-cf0c0c6abd40	485ccab6-382e-47b7-8673-3bbe1fec9f2a	60c0d5348ab29da3bd8cc69d91ae9ae8e507cae3406d981ee43d7119380c87f5	abbe4903-035b-4eac-a9cf-7c2e849049bf	2026-12-22 14:22:20.651	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 14:22:20.651	2026-12-15 14:22:20.652
668638ad-06b5-4d36-b803-6b5c4633702c	dc264dee-bdd7-4a72-951c-d38bd10562b5	1efd78eec84a42c207a749d9cdb562c89b51375e7b676d348d17b211d0a94603	2aac16cf-c2be-4379-a223-5909adb3d3ec	2026-12-22 14:22:20.698	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 14:22:20.698	2026-12-15 14:22:20.699
6b4070ee-9b49-42d1-a47e-c47aea6fa263	5591426b-bd98-48a0-98a7-8e1ebc646f3b	7424746e3c35491321a76f4469a33a0251e18c4f05e475e72c71dde74576009e	323cf42d-3355-42dc-89a3-badc0b324e4c	2026-12-22 14:22:20.742	100.112.27.53	Python-urllib/3.13	\N	\N	2026-12-15 14:22:20.742	2026-12-15 14:22:20.743
\.


--
-- Data for Name: user_permissions; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.user_permissions (id, user_id, permission, granted_by, created_at) FROM stdin;
\.


--
-- Data for Name: user_points; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.user_points (id, user_id, total, updated_at) FROM stdin;
01e9b4b2-5fe7-4eca-819a-66d2845aa1cc	5b97b7aa-cd77-4b72-b11e-71296187b3cf	0	2026-12-14 09:18:37.78
fffa9a7d-28d2-48e9-926a-0cd7dc3cfbde	5591426b-bd98-48a0-98a7-8e1ebc646f3b	0	2026-12-14 09:18:37.786
c1aac3ae-06e0-4b07-a631-56996949bf69	485ccab6-382e-47b7-8673-3bbe1fec9f2a	0	2026-12-14 09:18:37.789
03a69b13-f5d8-49aa-a9a7-4a6678b2556e	dc264dee-bdd7-4a72-951c-d38bd10562b5	0	2026-12-14 09:18:37.791
fe411dc4-5614-4a4f-b1e7-3afcf0c786c5	a629dcb2-87ba-423b-89b3-998a91a9b240	0	2026-12-14 09:18:37.794
61d84aee-4c2e-4087-bec6-60ff70d8501b	e9f29757-2a55-4666-ae25-9c523b173fe7	0	2026-12-14 09:18:37.797
5c0f26e7-5da7-4b09-90a6-b82cade81f52	8bcf9494-638e-4a30-a6b5-9746da46f2ac	0	2026-12-14 09:18:37.801
b9ab51c4-860e-408c-9cde-7eea5b942a0b	d26286d5-0323-4712-a451-f730e48308cd	0	2026-12-14 09:18:37.805
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.users (id, wecom_user_id, employee_no, name, dept_id, title, role, hire_date, birthday, birthday_visible, avatar_key, status, last_login_at, created_at, updated_at, deleted_at, username, password_hash) FROM stdin;
d26286d5-0323-4712-a451-f730e48308cd	song.chi	BD0025	宋迟	8f749587-676a-4a28-af96-32c17f3bdfba	客户成功经理	employee	2021-09-13 00:00:00	1993-11-25 00:00:00	t	\N	active	2026-12-15 13:53:38.32	2026-12-14 09:18:37.803	2026-12-15 13:53:38.327	\N	sc	scrypt$3668c4798ff30743b8d915d627df3510$e9646befed4bd5defd2f47505757c4618b71220e8b7a8a9550842dd450d7f8fe30b52cb5b1ddaa3abbb08e21b48f5fa20358191adea7c9df3a7c250c2de5b53e
a629dcb2-87ba-423b-89b3-998a91a9b240	xu.nian	BD0022	许念	429187a0-05be-496c-b560-e9fec615acb1	前端工程师	employee	2023-07-10 00:00:00	1996-12-03 00:00:00	t	\N	active	2026-12-15 13:53:38.071	2026-12-14 09:18:37.793	2026-12-15 13:53:38.078	\N	xn	scrypt$1921bc49b8a8905d3f8bd01e3da7335d$2d6f26f138cdc145dabe641fefe64f31a974f1279b67d48ab4797a82400f15695c041f2f587936f425a4874043401e702acb73f7634dc4b95be18930821780ab
e9f29757-2a55-4666-ae25-9c523b173fe7	zhou.jing	BD0023	周景	429187a0-05be-496c-b560-e9fec615acb1	后端工程师	employee	2022-11-01 00:00:00	\N	t	\N	active	2026-12-15 13:53:38.19	2026-12-14 09:18:37.796	2026-12-15 13:53:38.197	\N	zj	scrypt$1d990097df5e343236a6b204974f8721$0360a18743b136b147012cd5177b47208ac7b813a6221358e682939479b8be9ef162d4633ce19a7d1b0dfced37e1512ab122d51de107a0e4b644ce105695028f
8bcf9494-638e-4a30-a6b5-9746da46f2ac	he.wanqing	BD0024	何晚晴	5f53a61a-71d2-4a22-a390-bc8eb4ecb898	视觉设计师	employee	2023-03-06 00:00:00	1995-01-16 00:00:00	t	\N	active	2026-12-15 13:53:38.247	2026-12-14 09:18:37.799	2026-12-15 13:53:38.254	\N	hwq	scrypt$ff5e0d2bdd4a6b0cc7a3ee6a1607e2ac$e0571c1c736d417033d5c4d8c70f309724adb887672d405a90c675f07057e8f4d8b3c11a428c87ecd59b172a0decb96e700ce9306f6195e573d8ca1cb3a63f7f
5b97b7aa-cd77-4b72-b11e-71296187b3cf	lin.zhiwei	BD0001	管理员	73062541-5f33-4181-a166-f7c18ae4e0a7	平台管理员	admin	2020-03-02 00:00:00	\N	t	\N	active	2026-12-15 14:22:20.631	2026-12-14 09:18:37.774	2026-12-15 14:22:20.632	\N	admin	scrypt$7486ed1c3cc702fa508b9ddfe8ec90a4$4dd4cd3cd7821a63065ffc4698dc7cb4abd1438af40ae99e87a4c5cce07cee33dcaf9cb25457beedaa1253ec9183438aa3a4c8fcc577d8d74f4fd119abc5bc14
485ccab6-382e-47b7-8673-3bbe1fec9f2a	su.wan	BD0011	苏晚	56d0f7cb-0ad9-4e9a-ac4e-f71a56a24617	文化运营	reviewer	2021-04-12 00:00:00	1994-05-20 00:00:00	t	\N	active	2026-12-15 14:22:20.653	2026-12-14 09:18:37.787	2026-12-15 14:22:20.654	\N	sw	scrypt$d961c29dfdd1d64d5210867f91c3f983$c28e03376c97928fb58c38755bc68509005d76eb44e8984dd88fde1600beb01109b525f048ad22fe4b2f752895f41824a9a90c9e0d87add4607fd1230b2334dd
dc264dee-bdd7-4a72-951c-d38bd10562b5	gu.qinghe	BD0021	顾清和	f7f5c228-b317-4021-b983-d2e94bc405da	品牌经理	employee	2022-02-21 00:00:00	1992-09-08 00:00:00	t	\N	active	2026-12-15 14:22:20.703	2026-12-14 09:18:37.79	2026-12-15 14:22:20.704	\N	gqh	scrypt$8da7a103f0da0a1a8d0bd995576ea401$fb51f9faf267dae17b744b6d96356027a6bed0a3396c609367e5d148ae6efaa2fb73bdc9e290b0d9094c8fe625932360578acb5ad07176f6bb6660180dd30b4e
5591426b-bd98-48a0-98a7-8e1ebc646f3b	chen.yu	BD0002	陈屿	73062541-5f33-4181-a166-f7c18ae4e0a7	首席执行官	ceo	2019-06-18 00:00:00	\N	t	\N	active	2026-12-15 14:22:20.745	2026-12-14 09:18:37.785	2026-12-15 14:22:20.746	\N	cy	scrypt$408fc11a30cbf530c73e703f5a4c9ef0$b990badf7b69231c59f35d3f1f41d92cf6b55b5a3b417ba3d771c25ca194de87befcbda476bbb558eafb88f99861746155b43a838efb8b42327ac2ebdf2052ca
\.


--
-- Data for Name: video_callback_events; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.video_callback_events (id, video_id, event_type, payload, created_at) FROM stdin;
\.


--
-- Data for Name: video_reservations; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.video_reservations (id, video_id, user_id, created_at) FROM stdin;
\.


--
-- Data for Name: videos; Type: TABLE DATA; Schema: public; Owner: bd
--

COPY public.videos (id, kind, title, description, host_id, cover_key, stream_url, playback_url, start_at, end_at, duration, viewers, status, playback_status, transcode_status, reservation_count, published_at, archived_at, version, created_at, updated_at, deleted_at) FROM stdin;
7a40afd7-87da-426b-8588-8fd0700d3b69	recorded	半岛年度回顾 · 2026	这一年，我们一起走过的路。	\N	\N	\N	\N	\N	\N	186	240	published	none	none	0	2026-12-14 09:18:37.863	\N	1	2026-12-14 09:18:37.885	2026-12-14 09:18:37.885	\N
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: activities activities_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);


--
-- Name: activity_checkins activity_checkins_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.activity_checkins
    ADD CONSTRAINT activity_checkins_pkey PRIMARY KEY (id);


--
-- Name: activity_signups activity_signups_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.activity_signups
    ADD CONSTRAINT activity_signups_pkey PRIMARY KEY (id);


--
-- Name: admin_setting_approvals admin_setting_approvals_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.admin_setting_approvals
    ADD CONSTRAINT admin_setting_approvals_pkey PRIMARY KEY (id);


--
-- Name: admin_setting_versions admin_setting_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.admin_setting_versions
    ADD CONSTRAINT admin_setting_versions_pkey PRIMARY KEY (id);


--
-- Name: admin_settings admin_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.admin_settings
    ADD CONSTRAINT admin_settings_pkey PRIMARY KEY (id);


--
-- Name: ai_chunks ai_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_chunks
    ADD CONSTRAINT ai_chunks_pkey PRIMARY KEY (id);


--
-- Name: ai_citations ai_citations_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_citations
    ADD CONSTRAINT ai_citations_pkey PRIMARY KEY (id);


--
-- Name: ai_conversations ai_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_conversations
    ADD CONSTRAINT ai_conversations_pkey PRIMARY KEY (id);


--
-- Name: ai_eval_cases ai_eval_cases_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_eval_cases
    ADD CONSTRAINT ai_eval_cases_pkey PRIMARY KEY (id);


--
-- Name: ai_eval_runs ai_eval_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_eval_runs
    ADD CONSTRAINT ai_eval_runs_pkey PRIMARY KEY (id);


--
-- Name: ai_feedback ai_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_feedback
    ADD CONSTRAINT ai_feedback_pkey PRIMARY KEY (id);


--
-- Name: ai_messages ai_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ai_messages
    ADD CONSTRAINT ai_messages_pkey PRIMARY KEY (id);


--
-- Name: albums albums_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.albums
    ADD CONSTRAINT albums_pkey PRIMARY KEY (id);


--
-- Name: anniversary_events anniversary_events_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.anniversary_events
    ADD CONSTRAINT anniversary_events_pkey PRIMARY KEY (id);


--
-- Name: anniversary_wishes anniversary_wishes_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.anniversary_wishes
    ADD CONSTRAINT anniversary_wishes_pkey PRIMARY KEY (id);


--
-- Name: answer_votes answer_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.answer_votes
    ADD CONSTRAINT answer_votes_pkey PRIMARY KEY (id);


--
-- Name: answers answers_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.answers
    ADD CONSTRAINT answers_pkey PRIMARY KEY (id);


--
-- Name: app_grants app_grants_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.app_grants
    ADD CONSTRAINT app_grants_pkey PRIMARY KEY (id);


--
-- Name: apps apps_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.apps
    ADD CONSTRAINT apps_pkey PRIMARY KEY (id);


--
-- Name: attachments attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: card_redemptions card_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.card_redemptions
    ADD CONSTRAINT card_redemptions_pkey PRIMARY KEY (id);


--
-- Name: card_themes card_themes_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.card_themes
    ADD CONSTRAINT card_themes_pkey PRIMARY KEY (id);


--
-- Name: cards cards_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_pkey PRIMARY KEY (id);


--
-- Name: care_claims care_claims_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.care_claims
    ADD CONSTRAINT care_claims_pkey PRIMARY KEY (id);


--
-- Name: care_packages care_packages_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.care_packages
    ADD CONSTRAINT care_packages_pkey PRIMARY KEY (id);


--
-- Name: ceo_messages ceo_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ceo_messages
    ADD CONSTRAINT ceo_messages_pkey PRIMARY KEY (id);


--
-- Name: ceo_replies ceo_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.ceo_replies
    ADD CONSTRAINT ceo_replies_pkey PRIMARY KEY (id);


--
-- Name: club_members club_members_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.club_members
    ADD CONSTRAINT club_members_pkey PRIMARY KEY (id);


--
-- Name: clubs clubs_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.clubs
    ADD CONSTRAINT clubs_pkey PRIMARY KEY (id);


--
-- Name: coffee_gifts coffee_gifts_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.coffee_gifts
    ADD CONSTRAINT coffee_gifts_pkey PRIMARY KEY (id);


--
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);


--
-- Name: content_reviews content_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.content_reviews
    ADD CONSTRAINT content_reviews_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: directory_sync_runs directory_sync_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.directory_sync_runs
    ADD CONSTRAINT directory_sync_runs_pkey PRIMARY KEY (id);


--
-- Name: doc_feedback doc_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.doc_feedback
    ADD CONSTRAINT doc_feedback_pkey PRIMARY KEY (id);


--
-- Name: doc_versions doc_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.doc_versions
    ADD CONSTRAINT doc_versions_pkey PRIMARY KEY (id);


--
-- Name: docs docs_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.docs
    ADD CONSTRAINT docs_pkey PRIMARY KEY (id);


--
-- Name: festival_blessings festival_blessings_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.festival_blessings
    ADD CONSTRAINT festival_blessings_pkey PRIMARY KEY (id);


--
-- Name: festival_claims festival_claims_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.festival_claims
    ADD CONSTRAINT festival_claims_pkey PRIMARY KEY (id);


--
-- Name: festivals festivals_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.festivals
    ADD CONSTRAINT festivals_pkey PRIMARY KEY (id);


--
-- Name: forum_posts forum_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.forum_posts
    ADD CONSTRAINT forum_posts_pkey PRIMARY KEY (id);


--
-- Name: game_attempts game_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.game_attempts
    ADD CONSTRAINT game_attempts_pkey PRIMARY KEY (id);


--
-- Name: game_questions game_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.game_questions
    ADD CONSTRAINT game_questions_pkey PRIMARY KEY (id);


--
-- Name: honor_candidates honor_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.honor_candidates
    ADD CONSTRAINT honor_candidates_pkey PRIMARY KEY (id);


--
-- Name: honor_periods honor_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.honor_periods
    ADD CONSTRAINT honor_periods_pkey PRIMARY KEY (id);


--
-- Name: honor_results honor_results_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.honor_results
    ADD CONSTRAINT honor_results_pkey PRIMARY KEY (id);


--
-- Name: honor_votes honor_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.honor_votes
    ADD CONSTRAINT honor_votes_pkey PRIMARY KEY (id);


--
-- Name: kbar_members kbar_members_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.kbar_members
    ADD CONSTRAINT kbar_members_pkey PRIMARY KEY (id);


--
-- Name: kbar_posts kbar_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.kbar_posts
    ADD CONSTRAINT kbar_posts_pkey PRIMARY KEY (id);


--
-- Name: kbars kbars_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.kbars
    ADD CONSTRAINT kbars_pkey PRIMARY KEY (id);


--
-- Name: media_assets media_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);


--
-- Name: news news_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.news
    ADD CONSTRAINT news_pkey PRIMARY KEY (id);


--
-- Name: news_share_links news_share_links_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.news_share_links
    ADD CONSTRAINT news_share_links_pkey PRIMARY KEY (id);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: outbox outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.outbox
    ADD CONSTRAINT outbox_pkey PRIMARY KEY (id);


--
-- Name: photos photos_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);


--
-- Name: points_adjustments points_adjustments_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.points_adjustments
    ADD CONSTRAINT points_adjustments_pkey PRIMARY KEY (id);


--
-- Name: points_daily_counters points_daily_counters_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.points_daily_counters
    ADD CONSTRAINT points_daily_counters_pkey PRIMARY KEY (id);


--
-- Name: points_ledger points_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.points_ledger
    ADD CONSTRAINT points_ledger_pkey PRIMARY KEY (id);


--
-- Name: points_rules points_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.points_rules
    ADD CONSTRAINT points_rules_pkey PRIMARY KEY (id);


--
-- Name: poll_options poll_options_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.poll_options
    ADD CONSTRAINT poll_options_pkey PRIMARY KEY (id);


--
-- Name: poll_votes poll_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.poll_votes
    ADD CONSTRAINT poll_votes_pkey PRIMARY KEY (id);


--
-- Name: polls polls_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.polls
    ADD CONSTRAINT polls_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: reactions reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.reactions
    ADD CONSTRAINT reactions_pkey PRIMARY KEY (id);


--
-- Name: resource_requests resource_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.resource_requests
    ADD CONSTRAINT resource_requests_pkey PRIMARY KEY (id);


--
-- Name: resources resources_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: search_queries search_queries_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.search_queries
    ADD CONSTRAINT search_queries_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_points user_points_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.user_points
    ADD CONSTRAINT user_points_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: video_callback_events video_callback_events_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.video_callback_events
    ADD CONSTRAINT video_callback_events_pkey PRIMARY KEY (id);


--
-- Name: video_reservations video_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.video_reservations
    ADD CONSTRAINT video_reservations_pkey PRIMARY KEY (id);


--
-- Name: videos videos_pkey; Type: CONSTRAINT; Schema: public; Owner: bd
--

ALTER TABLE ONLY public.videos
    ADD CONSTRAINT videos_pkey PRIMARY KEY (id);


--
-- Name: activities_club_id_start_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX activities_club_id_start_at_idx ON public.activities USING btree (club_id, start_at);


--
-- Name: activities_status_start_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX activities_status_start_at_idx ON public.activities USING btree (status, start_at);


--
-- Name: activity_checkins_activity_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX activity_checkins_activity_id_user_id_key ON public.activity_checkins USING btree (activity_id, user_id);


--
-- Name: activity_signups_activity_id_status_signup_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX activity_signups_activity_id_status_signup_at_idx ON public.activity_signups USING btree (activity_id, status, signup_at);


--
-- Name: activity_signups_activity_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX activity_signups_activity_id_user_id_key ON public.activity_signups USING btree (activity_id, user_id);


--
-- Name: admin_setting_versions_key_version_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX admin_setting_versions_key_version_key ON public.admin_setting_versions USING btree (key, version);


--
-- Name: admin_settings_key_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX admin_settings_key_key ON public.admin_settings USING btree (key);


--
-- Name: ai_chunks_source_type_source_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX ai_chunks_source_type_source_id_idx ON public.ai_chunks USING btree (source_type, source_id);


--
-- Name: ai_citations_message_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX ai_citations_message_id_idx ON public.ai_citations USING btree (message_id);


--
-- Name: ai_conversations_user_id_updated_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX ai_conversations_user_id_updated_at_idx ON public.ai_conversations USING btree (user_id, updated_at);


--
-- Name: ai_feedback_message_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX ai_feedback_message_id_user_id_key ON public.ai_feedback USING btree (message_id, user_id);


--
-- Name: ai_messages_conversation_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX ai_messages_conversation_id_created_at_idx ON public.ai_messages USING btree (conversation_id, created_at);


--
-- Name: albums_owner_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX albums_owner_id_idx ON public.albums USING btree (owner_id);


--
-- Name: albums_visibility_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX albums_visibility_created_at_idx ON public.albums USING btree (visibility, created_at);


--
-- Name: anniversary_events_date_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX anniversary_events_date_idx ON public.anniversary_events USING btree (date);


--
-- Name: anniversary_events_user_id_date_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX anniversary_events_user_id_date_key ON public.anniversary_events USING btree (user_id, date);


--
-- Name: anniversary_wishes_event_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX anniversary_wishes_event_id_created_at_idx ON public.anniversary_wishes USING btree (event_id, created_at);


--
-- Name: answer_votes_answer_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX answer_votes_answer_id_user_id_key ON public.answer_votes USING btree (answer_id, user_id);


--
-- Name: answers_author_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX answers_author_id_idx ON public.answers USING btree (author_id);


--
-- Name: answers_question_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX answers_question_id_created_at_idx ON public.answers USING btree (question_id, created_at);


--
-- Name: app_grants_app_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX app_grants_app_id_idx ON public.app_grants USING btree (app_id);


--
-- Name: attachments_owner_type_owner_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX attachments_owner_type_owner_id_idx ON public.attachments USING btree (owner_type, owner_id);


--
-- Name: audit_logs_actor_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX audit_logs_actor_id_created_at_idx ON public.audit_logs USING btree (actor_id, created_at);


--
-- Name: audit_logs_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX audit_logs_created_at_idx ON public.audit_logs USING btree (created_at);


--
-- Name: audit_logs_target_type_target_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX audit_logs_target_type_target_id_idx ON public.audit_logs USING btree (target_type, target_id);


--
-- Name: card_redemptions_card_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX card_redemptions_card_id_key ON public.card_redemptions USING btree (card_id);


--
-- Name: card_themes_code_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX card_themes_code_key ON public.card_themes USING btree (code);


--
-- Name: cards_code_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX cards_code_key ON public.cards USING btree (code);


--
-- Name: cards_from_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX cards_from_user_id_created_at_idx ON public.cards USING btree (from_user_id, created_at);


--
-- Name: cards_status_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX cards_status_idx ON public.cards USING btree (status);


--
-- Name: cards_to_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX cards_to_user_id_created_at_idx ON public.cards USING btree (to_user_id, created_at);


--
-- Name: care_claims_user_id_package_id_date_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX care_claims_user_id_package_id_date_key ON public.care_claims USING btree (user_id, package_id, date);


--
-- Name: ceo_messages_status_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX ceo_messages_status_created_at_idx ON public.ceo_messages USING btree (status, created_at);


--
-- Name: ceo_replies_message_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX ceo_replies_message_id_key ON public.ceo_replies USING btree (message_id);


--
-- Name: club_members_club_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX club_members_club_id_user_id_key ON public.club_members USING btree (club_id, user_id);


--
-- Name: club_members_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX club_members_user_id_idx ON public.club_members USING btree (user_id);


--
-- Name: coffee_gifts_event_id_from_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX coffee_gifts_event_id_from_user_id_key ON public.coffee_gifts USING btree (event_id, from_user_id);


--
-- Name: comments_post_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX comments_post_id_created_at_idx ON public.comments USING btree (post_id, created_at);


--
-- Name: content_reviews_status_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX content_reviews_status_created_at_idx ON public.content_reviews USING btree (status, created_at);


--
-- Name: content_reviews_target_type_target_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX content_reviews_target_type_target_id_key ON public.content_reviews USING btree (target_type, target_id);


--
-- Name: departments_parentId_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX "departments_parentId_idx" ON public.departments USING btree ("parentId");


--
-- Name: departments_wecomDeptId_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX "departments_wecomDeptId_key" ON public.departments USING btree ("wecomDeptId");


--
-- Name: doc_feedback_doc_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX doc_feedback_doc_id_user_id_key ON public.doc_feedback USING btree (doc_id, user_id);


--
-- Name: doc_versions_doc_id_version_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX doc_versions_doc_id_version_key ON public.doc_versions USING btree (doc_id, version);


--
-- Name: docs_category_status_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX docs_category_status_idx ON public.docs USING btree (category, status);


--
-- Name: docs_visibility_updated_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX docs_visibility_updated_at_idx ON public.docs USING btree (visibility, updated_at);


--
-- Name: festival_blessings_festival_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX festival_blessings_festival_id_created_at_idx ON public.festival_blessings USING btree (festival_id, created_at);


--
-- Name: festival_blessings_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX festival_blessings_user_id_idx ON public.festival_blessings USING btree (user_id);


--
-- Name: festival_claims_festival_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX festival_claims_festival_id_user_id_key ON public.festival_claims USING btree (festival_id, user_id);


--
-- Name: festivals_status_date_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX festivals_status_date_idx ON public.festivals USING btree (status, date);


--
-- Name: forum_posts_author_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX forum_posts_author_id_idx ON public.forum_posts USING btree (author_id);


--
-- Name: forum_posts_board_published_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX forum_posts_board_published_at_idx ON public.forum_posts USING btree (board, published_at);


--
-- Name: forum_posts_status_published_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX forum_posts_status_published_at_idx ON public.forum_posts USING btree (status, published_at);


--
-- Name: game_attempts_user_id_submitted_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX game_attempts_user_id_submitted_at_idx ON public.game_attempts USING btree (user_id, submitted_at);


--
-- Name: honor_candidates_period_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX honor_candidates_period_id_user_id_key ON public.honor_candidates USING btree (period_id, user_id);


--
-- Name: honor_periods_code_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX honor_periods_code_key ON public.honor_periods USING btree (code);


--
-- Name: honor_results_period_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX honor_results_period_id_idx ON public.honor_results USING btree (period_id);


--
-- Name: honor_votes_period_id_candidate_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX honor_votes_period_id_candidate_user_id_idx ON public.honor_votes USING btree (period_id, candidate_user_id);


--
-- Name: honor_votes_period_id_voter_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX honor_votes_period_id_voter_id_key ON public.honor_votes USING btree (period_id, voter_id);


--
-- Name: kbar_members_kbar_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX kbar_members_kbar_id_user_id_key ON public.kbar_members USING btree (kbar_id, user_id);


--
-- Name: kbar_members_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX kbar_members_user_id_idx ON public.kbar_members USING btree (user_id);


--
-- Name: kbar_posts_kbar_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX kbar_posts_kbar_id_created_at_idx ON public.kbar_posts USING btree (kbar_id, created_at);


--
-- Name: media_assets_key_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX media_assets_key_key ON public.media_assets USING btree (key);


--
-- Name: media_assets_owner_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX media_assets_owner_id_idx ON public.media_assets USING btree (owner_id);


--
-- Name: news_category_published_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX news_category_published_at_idx ON public.news USING btree (category, published_at);


--
-- Name: news_pinned_published_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX news_pinned_published_at_idx ON public.news USING btree (pinned, published_at);


--
-- Name: news_share_links_news_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX news_share_links_news_id_idx ON public.news_share_links USING btree (news_id);


--
-- Name: news_share_links_token_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX news_share_links_token_key ON public.news_share_links USING btree (token);


--
-- Name: news_status_published_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX news_status_published_at_idx ON public.news USING btree (status, published_at);


--
-- Name: notification_preferences_user_id_type_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX notification_preferences_user_id_type_key ON public.notification_preferences USING btree (user_id, type);


--
-- Name: notifications_dedupe_key_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX notifications_dedupe_key_key ON public.notifications USING btree (dedupe_key);


--
-- Name: notifications_user_id_read_at_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX notifications_user_id_read_at_created_at_idx ON public.notifications USING btree (user_id, read_at, created_at);


--
-- Name: outbox_status_next_retry_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX outbox_status_next_retry_at_idx ON public.outbox USING btree (status, next_retry_at);


--
-- Name: photos_album_id_sort_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX photos_album_id_sort_idx ON public.photos USING btree (album_id, sort);


--
-- Name: points_adjustments_status_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX points_adjustments_status_created_at_idx ON public.points_adjustments USING btree (status, created_at);


--
-- Name: points_daily_counters_user_id_date_event_type_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX points_daily_counters_user_id_date_event_type_key ON public.points_daily_counters USING btree (user_id, date, event_type);


--
-- Name: points_ledger_event_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX points_ledger_event_id_key ON public.points_ledger USING btree (event_id);


--
-- Name: points_ledger_event_type_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX points_ledger_event_type_created_at_idx ON public.points_ledger USING btree (event_type, created_at);


--
-- Name: points_ledger_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX points_ledger_user_id_created_at_idx ON public.points_ledger USING btree (user_id, created_at);


--
-- Name: points_rules_event_type_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX points_rules_event_type_key ON public.points_rules USING btree (event_type);


--
-- Name: poll_options_poll_id_sort_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX poll_options_poll_id_sort_idx ON public.poll_options USING btree (poll_id, sort);


--
-- Name: poll_votes_poll_id_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX poll_votes_poll_id_user_id_idx ON public.poll_votes USING btree (poll_id, user_id);


--
-- Name: poll_votes_poll_id_user_id_option_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX poll_votes_poll_id_user_id_option_id_key ON public.poll_votes USING btree (poll_id, user_id, option_id);


--
-- Name: polls_status_end_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX polls_status_end_at_idx ON public.polls USING btree (status, end_at);


--
-- Name: questions_solved_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX questions_solved_created_at_idx ON public.questions USING btree (solved, created_at);


--
-- Name: questions_status_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX questions_status_created_at_idx ON public.questions USING btree (status, created_at);


--
-- Name: reactions_target_type_target_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX reactions_target_type_target_id_idx ON public.reactions USING btree (target_type, target_id);


--
-- Name: reactions_target_type_target_id_user_id_kind_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX reactions_target_type_target_id_user_id_kind_key ON public.reactions USING btree (target_type, target_id, user_id, kind);


--
-- Name: resource_requests_requester_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX resource_requests_requester_id_idx ON public.resource_requests USING btree (requester_id);


--
-- Name: resource_requests_resource_id_requester_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX resource_requests_resource_id_requester_id_key ON public.resource_requests USING btree (resource_id, requester_id);


--
-- Name: resources_kind_status_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX resources_kind_status_created_at_idx ON public.resources USING btree (kind, status, created_at);


--
-- Name: resources_owner_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX resources_owner_id_idx ON public.resources USING btree (owner_id);


--
-- Name: roles_code_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX roles_code_key ON public.roles USING btree (code);


--
-- Name: search_queries_created_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX search_queries_created_at_idx ON public.search_queries USING btree (created_at);


--
-- Name: sessions_family_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX sessions_family_id_idx ON public.sessions USING btree (family_id);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX sessions_user_id_idx ON public.sessions USING btree (user_id);


--
-- Name: user_permissions_permission_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX user_permissions_permission_idx ON public.user_permissions USING btree (permission);


--
-- Name: user_permissions_user_id_permission_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX user_permissions_user_id_permission_key ON public.user_permissions USING btree (user_id, permission);


--
-- Name: user_points_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX user_points_user_id_key ON public.user_points USING btree (user_id);


--
-- Name: users_dept_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX users_dept_id_idx ON public.users USING btree (dept_id);


--
-- Name: users_status_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX users_status_idx ON public.users USING btree (status);


--
-- Name: users_username_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX users_username_key ON public.users USING btree (username);


--
-- Name: users_wecom_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX users_wecom_user_id_key ON public.users USING btree (wecom_user_id);


--
-- Name: video_callback_events_video_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX video_callback_events_video_id_idx ON public.video_callback_events USING btree (video_id);


--
-- Name: video_reservations_user_id_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX video_reservations_user_id_idx ON public.video_reservations USING btree (user_id);


--
-- Name: video_reservations_video_id_user_id_key; Type: INDEX; Schema: public; Owner: bd
--

CREATE UNIQUE INDEX video_reservations_video_id_user_id_key ON public.video_reservations USING btree (video_id, user_id);


--
-- Name: videos_kind_start_at_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX videos_kind_start_at_idx ON public.videos USING btree (kind, start_at);


--
-- Name: videos_status_idx; Type: INDEX; Schema: public; Owner: bd
--

CREATE INDEX videos_status_idx ON public.videos USING btree (status);


--
-- PostgreSQL database dump complete
--

