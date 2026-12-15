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
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: activities; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: activity_checkins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_checkins (
    id text NOT NULL,
    activity_id text NOT NULL,
    user_id text NOT NULL,
    checked_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    operator_id text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: activity_signups; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: admin_setting_approvals; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: admin_setting_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_setting_versions (
    id text NOT NULL,
    key text NOT NULL,
    version integer NOT NULL,
    value jsonb NOT NULL,
    created_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: admin_settings; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ai_chunks; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ai_citations; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ai_conversations; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ai_eval_cases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_eval_cases (
    id text NOT NULL,
    question text NOT NULL,
    expected text,
    tags text[] DEFAULT ARRAY[]::text[],
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ai_eval_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_eval_runs (
    id text NOT NULL,
    case_id text NOT NULL,
    result text NOT NULL,
    latency_ms integer,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ai_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_feedback (
    id text NOT NULL,
    message_id text NOT NULL,
    user_id text NOT NULL,
    helpful boolean NOT NULL,
    reason text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ai_messages; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: albums; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: anniversary_events; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: anniversary_wishes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.anniversary_wishes (
    id text NOT NULL,
    event_id text NOT NULL,
    user_id text NOT NULL,
    text text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp(3) without time zone
);


--
-- Name: answer_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.answer_votes (
    id text NOT NULL,
    answer_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: answers; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: app_grants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_grants (
    id text NOT NULL,
    app_id text NOT NULL,
    scope_type text NOT NULL,
    scope_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: apps; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attachments (
    id text NOT NULL,
    owner_type text NOT NULL,
    owner_id text NOT NULL,
    media_id text NOT NULL,
    name text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: card_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.card_redemptions (
    id text NOT NULL,
    card_id text NOT NULL,
    operator_id text NOT NULL,
    place text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: card_themes; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: cards; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: care_claims; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: care_packages; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ceo_messages; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: ceo_replies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ceo_replies (
    id text NOT NULL,
    message_id text NOT NULL,
    author_id text NOT NULL,
    body text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Name: club_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.club_members (
    id text NOT NULL,
    club_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: clubs; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: coffee_gifts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coffee_gifts (
    id text NOT NULL,
    event_id text NOT NULL,
    from_user_id text NOT NULL,
    to_user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: comments; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: content_reviews; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: directory_sync_runs; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: doc_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doc_feedback (
    id text NOT NULL,
    doc_id text NOT NULL,
    user_id text NOT NULL,
    helpful boolean NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Name: doc_versions; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: docs; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: festival_blessings; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: festival_claims; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.festival_claims (
    id text NOT NULL,
    festival_id text NOT NULL,
    user_id text NOT NULL,
    claimed_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: festivals; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: forum_posts; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: game_attempts; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: game_questions; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: honor_candidates; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: honor_periods; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: honor_results; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: honor_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.honor_votes (
    id text NOT NULL,
    period_id text NOT NULL,
    candidate_user_id text NOT NULL,
    voter_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: kbar_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.kbar_members (
    id text NOT NULL,
    kbar_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: kbar_posts; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: kbars; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: media_assets; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: news; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: news_share_links; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: outbox; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: photos; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: points_adjustments; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: points_daily_counters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.points_daily_counters (
    id text NOT NULL,
    user_id text NOT NULL,
    date text NOT NULL,
    event_type text NOT NULL,
    count integer DEFAULT 0 NOT NULL,
    points integer DEFAULT 0 NOT NULL
);


--
-- Name: points_ledger; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: points_rules; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: poll_options; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.poll_options (
    id text NOT NULL,
    poll_id text NOT NULL,
    text text NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    vote_count integer DEFAULT 0 NOT NULL
);


--
-- Name: poll_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.poll_votes (
    id text NOT NULL,
    poll_id text NOT NULL,
    option_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Name: polls; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reactions (
    id text NOT NULL,
    target_type text NOT NULL,
    target_id text NOT NULL,
    user_id text NOT NULL,
    kind text DEFAULT 'like'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: resource_requests; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: resources; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: search_queries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.search_queries (
    id text NOT NULL,
    query_hash text NOT NULL,
    query_length integer NOT NULL,
    type text DEFAULT 'all'::text NOT NULL,
    result_count integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: user_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_permissions (
    id text NOT NULL,
    user_id text NOT NULL,
    permission text NOT NULL,
    granted_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: user_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_points (
    id text NOT NULL,
    user_id text NOT NULL,
    total integer DEFAULT 0 NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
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


--
-- Name: video_callback_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_callback_events (
    id text NOT NULL,
    video_id text,
    event_type text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: video_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_reservations (
    id text NOT NULL,
    video_id text NOT NULL,
    user_id text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: videos; Type: TABLE; Schema: public; Owner: -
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


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
dd58a009-7a17-4b8b-a03d-94e467cc23a4	38a2ab479512779f53c272dae0190f78d30fb49852406b1d180f04b21ff3dd9d	2026-12-14 17:18:28.933453+08	0001_init	\N	\N	2026-12-14 17:18:28.348482+08	1
4a298f58-8363-4cb1-baf6-33b018d3455a	e5802497e8b8f598a876789ef45133bd0c3f27b0fba4d8309fa52710623fa734	2026-12-14 23:01:46.282303+08	0002_add_local_admin_credentials	\N	\N	2026-12-14 23:01:46.255687+08	1
\.


--
-- Data for Name: activities; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.activities (id, club_id, title, description, start_at, end_at, place, quota, status, created_by, published_at, rsvp_deadline_at, rsvp_closed_at, waitlist_enabled, joined_count, waitlist_count, cancelled_reason, cancelled_at, cancelled_by, archived_at, updated_by, version, created_at, updated_at, deleted_at) FROM stdin;
cdadf35d-9039-4f3e-a81c-c386d58c15eb	b91450ee-b51c-406a-a2b0-fb80fba439bf	周三夜跑 · 滨江线	集合点：公司一楼大堂。	2026-12-17 09:18:37.863	2026-12-17 10:48:37.863	滨江绿道	20	published	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:18:37.863	2026-12-16 09:18:37.863	\N	t	0	0	\N	\N	\N	\N	\N	1	2026-12-14 09:18:37.912	2026-12-14 09:37:51.533	\N
\.


--
-- Data for Name: activity_checkins; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.activity_checkins (id, activity_id, user_id, checked_at, operator_id, created_at) FROM stdin;
\.


--
-- Data for Name: activity_signups; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.activity_signups (id, activity_id, user_id, status, signup_at, cancelled_at, cancelled_reason, promoted_at, promotion_count, source, created_at, updated_at) FROM stdin;
7b543375-c20e-470a-861e-2817bb2fd0d6	cdadf35d-9039-4f3e-a81c-c386d58c15eb	485ccab6-382e-47b7-8673-3bbe1fec9f2a	cancelled	2026-12-14 09:37:51.514	2026-12-14 09:37:51.529	self_cancelled	\N	0	web	2026-12-14 09:37:51.514	2026-12-14 09:37:51.532
\.


--
-- Data for Name: admin_setting_approvals; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_setting_approvals (id, key, version, requested_by, approved_by, status, created_at) FROM stdin;
\.


--
-- Data for Name: admin_setting_versions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_setting_versions (id, key, version, value, created_by, created_at) FROM stdin;
52237b16-d3d5-43c1-b0ac-9f2f6e2b0327	ai.config	1	{"starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"]}	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 14:40:18.549
\.


--
-- Data for Name: admin_settings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admin_settings (id, key, value, version, updated_by, created_at, updated_at) FROM stdin;
1c08288a-bb9f-4dda-91ed-b6191450cf18	home.block.ai.enabled	false	1	\N	2026-12-14 09:18:37.807	2026-12-14 09:18:37.807
6945aba6-82db-4bfa-b6b9-5f8244744368	news.push.enabled	false	1	\N	2026-12-14 09:18:37.813	2026-12-14 09:18:37.813
60482b41-e9b0-4123-b89c-2975602cb28a	home.config	{"ai": {"enabled": false}, "feed": {"title": "社区新鲜事", "enabled": true}, "hero": {"ctaTo": "/news", "title": "让每一次相遇，都成为温暖的开始", "eyebrow": "半岛医疗 · 桃花岛社区", "ctaLabel": "走进社区", "subtitle": "在这里，看见公司的此刻，也看见彼此。"}, "today": {"title": "今日岛上", "enabled": true}, "version": 1, "quickKeys": [{"to": "/news", "key": "news", "label": "半岛要闻"}, {"to": "/albums", "key": "albums", "label": "光影相册"}, {"to": "/videos", "key": "videos", "label": "视频与直播"}, {"to": "/festival", "key": "festival", "label": "节日关怀"}, {"to": "/docs", "key": "docs", "label": "知识库"}, {"to": "/forum", "key": "forum", "label": "桃花论坛"}]}	1	\N	2026-12-14 09:18:37.816	2026-12-14 09:18:37.816
8b70beae-ab6b-408e-bf49-6140ec8de09a	community.manifest	{"name": "桃花岛社区", "slogan": "让医疗更温暖", "company": "半岛医疗", "footerNote": "半岛医疗文化交流平台"}	1	\N	2026-12-14 09:18:37.819	2026-12-14 09:18:37.819
4eb8430c-7bf1-415a-aea3-5a27662f2e77	ai.config	{"starters": ["报销单据丢了怎么办", "年假可以跨年结转吗", "客户要检测报告找谁", "最近有什么活动可以报名"]}	1	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 14:40:18.549	2026-12-14 14:40:18.549
\.


--
-- Data for Name: ai_chunks; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_chunks (id, source_type, source_id, title, section, content, embedding, visibility, department_ids, updated_at, invalidated_at) FROM stdin;
\.


--
-- Data for Name: ai_citations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_citations (id, message_id, source_type, source_id, title, section, url, score) FROM stdin;
\.


--
-- Data for Name: ai_conversations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_conversations (id, user_id, title, message_count, last_message_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: ai_eval_cases; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_eval_cases (id, question, expected, tags, created_at) FROM stdin;
\.


--
-- Data for Name: ai_eval_runs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_eval_runs (id, case_id, result, latency_ms, created_at) FROM stdin;
\.


--
-- Data for Name: ai_feedback; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_feedback (id, message_id, user_id, helpful, reason, created_at) FROM stdin;
\.


--
-- Data for Name: ai_messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_messages (id, conversation_id, role, content, status, citations, tokens, latency_ms, feedback, model, request_id, error_code, finish_reason, partial, created_at) FROM stdin;
\.


--
-- Data for Name: albums; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.albums (id, title, description, cover_key, cover_photo_id, date, visibility, department_ids, owner_id, photo_count, version, created_at, updated_at, deleted_at) FROM stdin;
13964267-c6f2-4d93-8190-48f615e177d3	2026 年度团建 · 山海之间	把笑声留在海边，把彼此留在心里。	\N	\N	2026-10-18 00:00:00	all	{}	485ccab6-382e-47b7-8673-3bbe1fec9f2a	3	1	2026-12-14 09:18:37.876	2026-12-14 09:18:37.876	\N
\.


--
-- Data for Name: anniversary_events; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.anniversary_events (id, user_id, year, date, quote, status, popup_seen_at, created_at) FROM stdin;
\.


--
-- Data for Name: anniversary_wishes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.anniversary_wishes (id, event_id, user_id, text, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: answer_votes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.answer_votes (id, answer_id, user_id, created_at) FROM stdin;
\.


--
-- Data for Name: answers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.answers (id, question_id, author_id, body, vote_count, accepted, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: app_grants; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.app_grants (id, app_id, scope_type, scope_id, created_at) FROM stdin;
\.


--
-- Data for Name: apps; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.apps (id, name, type, description, status, url, mount_type, permissions, sort, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: attachments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.attachments (id, owner_type, owner_id, media_id, name, created_at) FROM stdin;
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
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
\.


--
-- Data for Name: card_redemptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.card_redemptions (id, card_id, operator_id, place, created_at) FROM stdin;
\.


--
-- Data for Name: card_themes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.card_themes (id, code, name, color, deep, front_key, slogan, en, active, sort) FROM stdin;
e14aaa54-a0fc-47ec-8a94-e7825ce81930	professional	专业	#F6C445	#7A5A10	\N	专业是半岛的底色	PROFESSIONAL	t	1
3cfed466-dde2-4f4b-84e8-486afd66fe05	innovation	创新	#1F5C8B	#0E3550	\N	把想法变成答案	INNOVATION	t	2
da2c7851-5b94-43e1-a53d-8ac1be3a99c0	customer	客户	#F49BC0	#8A2E52	\N	以客户之心为心	CUSTOMER	t	3
f75d0d76-4cee-431a-89ea-104d6cb6e783	collaboration	协作	#2FA36B	#135A38	\N	一个人走得快，一群人走得远	TOGETHER	t	4
\.


--
-- Data for Name: cards; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cards (id, theme_id, from_user_id, to_user_id, tag, message, code, status, expires_at, redeemed_at, redeemed_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: care_claims; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.care_claims (id, user_id, package_id, date, claimed_at, attendance_ref, created_at) FROM stdin;
\.


--
-- Data for Name: care_packages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.care_packages (id, name, type, value, time_window, icon, description, active, sort) FROM stdin;
5f0190cd-5ed3-4c8d-8b90-864e4bfa1094	能量下午茶	drink	任选一杯	14:00-17:00	coffee	忙碌的下午，给自己一杯咖啡的时间。	t	1
760542a4-1627-42f0-b29e-f1ef5a25df23	温暖加班餐	meal	一份热餐	19:00-21:00	meal	晚归的灯，也有一碗热汤。	t	2
c5a39c1c-537b-476e-8820-83e8bae81495	生日小礼	gift	生日礼物一份	\N	gift	属于你的日子，社区与你一起记得。	t	3
\.


--
-- Data for Name: ceo_messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ceo_messages (id, author_id, dept, body, like_count, status, replied_at, pinned, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: ceo_replies; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ceo_replies (id, message_id, author_id, body, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: club_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.club_members (id, club_id, user_id, role, created_at) FROM stdin;
6df993be-2e87-4272-be47-8aa49ed707bf	b91450ee-b51c-406a-a2b0-fb80fba439bf	5b97b7aa-cd77-4b72-b11e-71296187b3cf	owner	2026-12-14 09:18:37.907
f726d27f-ea3d-4cea-a56d-c0cadf9a71d6	b91450ee-b51c-406a-a2b0-fb80fba439bf	485ccab6-382e-47b7-8673-3bbe1fec9f2a	member	2026-12-14 09:37:51.526
\.


--
-- Data for Name: clubs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clubs (id, name, icon, description, member_count, owner_id, created_at, updated_at) FROM stdin;
b91450ee-b51c-406a-a2b0-fb80fba439bf	半岛跑步俱乐部	run	每周三傍晚，一起跑过城市的灯。	2	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:18:37.904	2026-12-14 09:37:51.526
\.


--
-- Data for Name: coffee_gifts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.coffee_gifts (id, event_id, from_user_id, to_user_id, created_at) FROM stdin;
\.


--
-- Data for Name: comments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.comments (id, post_id, author_id, body, parent_id, deleted_by, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: content_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.content_reviews (id, target_type, target_id, status, submitted_by, reviewer_id, reason, reviewed_at, version, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: -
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
-- Data for Name: directory_sync_runs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.directory_sync_runs (id, kind, status, stats, started_at, finished_at, error) FROM stdin;
\.


--
-- Data for Name: doc_feedback; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.doc_feedback (id, doc_id, user_id, helpful, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: doc_versions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.doc_versions (id, doc_id, version, title, body, created_by, created_at) FROM stdin;
\.


--
-- Data for Name: docs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.docs (id, title, category, summary, body, author_id, visibility, department_ids, version, view_count, status, published_at, updated_by, created_at, updated_at, deleted_at) FROM stdin;
931807ce-cd5b-4d9d-8d5a-020b5dec601e	新人入职指南	onboarding	入职第一周需要知道的一切。	[{"text": "欢迎加入半岛", "type": "heading"}, {"text": "请先完成账号激活，并阅读《半岛文化手册》。", "type": "paragraph"}, {"type": "list", "items": ["领取工位与设备", "加入部门群", "完成新人闯关"]}]	485ccab6-382e-47b7-8673-3bbe1fec9f2a	all	{}	1	312	published	2026-12-14 09:18:37.863	\N	2026-12-14 09:18:37.898	2026-12-14 09:18:37.898	\N
9cd0a4fd-b584-4853-9d45-1022afd5a8e8	内容发布规范	operation	论坛、新闻与相册的发布与审核约定。	[{"text": "所有对外可见内容均需经过审核，请勿发布敏感信息。", "type": "paragraph"}]	5b97b7aa-cd77-4b72-b11e-71296187b3cf	all	{}	1	97	published	2026-12-14 09:18:37.863	\N	2026-12-14 09:18:37.898	2026-12-14 09:18:37.898	\N
\.


--
-- Data for Name: festival_blessings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.festival_blessings (id, festival_id, user_id, text, status, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: festival_claims; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.festival_claims (id, festival_id, user_id, claimed_at) FROM stdin;
e4f5652c-3276-4b59-bc55-0b667b7315d9	4edadc92-09bc-429c-b82b-ebd6264bf20c	5b97b7aa-cd77-4b72-b11e-71296187b3cf	2026-12-14 09:50:49.396
\.


--
-- Data for Name: festivals; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.festivals (id, name, icon, date, description, gift, status, blessing_read_only, past, created_at, updated_at, deleted_at) FROM stdin;
4edadc92-09bc-429c-b82b-ebd6264bf20c	元旦	sunrise	2027-01-01 00:00:00	新的一年，愿你所行皆坦途，所愿皆成真。	新年福袋	active	f	\N	2026-12-14 09:18:37.891	2026-12-14 09:18:37.891	\N
\.


--
-- Data for Name: forum_posts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.forum_posts (id, board, title, body, author_id, status, reject_reason, like_count, comment_count, tags, pinned, reviewed_at, reviewer_id, published_at, edited_at, deleted_by, version, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: game_attempts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.game_attempts (id, user_id, status, score, correct_count, answers, best_before, best_after, started_at, submitted_at) FROM stdin;
\.


--
-- Data for Name: game_questions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.game_questions (id, stem, options, answer_index, explanation, status, sort, created_at, updated_at) FROM stdin;
87e9c2df-942f-4814-b134-05c79bbd5e84	半岛医疗的使命是什么？	["让医疗更温暖", "让医疗更专业", "为客户创造价值", "让每个人更健康"]	0	使命：让医疗更温暖。	published	1	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
19a483e2-0806-4cfa-8158-bc2a796a9ffc	提交论坛帖子后，通常需要经过什么流程？	["直接发布", "运营审核后发布", "CEO 审批", "无需任何流程"]	1	论坛内容采用先审后发。	published	2	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
14e42f24-6f4d-4195-9614-b75d00b5f8b8	点赞卡送出后，收卡人如何兑现？	["自动到账", "由运营统一发放", "到指定地点出示卡码核销", "联系 HR 领取"]	2	凭卡码线下核销。	published	3	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
aec9fdff-66ee-4c5e-9250-1549935c2137	知识库文档的可见范围可以设置为什么？	["仅自己", "全员或指定部门", "仅管理员", "仅本部门"]	1	支持全员可见或按部门授权。	published	4	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
d2ab2d4f-d955-406e-9a74-58d0ea0c7dd2	活动名额已满时，报名会进入哪里？	["直接失败", "候选池", "候补队列", "自动扩容"]	2	开启候补时进入候补队列。	published	5	2026-12-14 09:18:37.859	2026-12-14 09:18:37.859
\.


--
-- Data for Name: honor_candidates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.honor_candidates (id, period_id, user_id, reason, base_votes, status, vote_count, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: honor_periods; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.honor_periods (id, code, label, title, deadline, status, rules, published_at, created_at, updated_at) FROM stdin;
5f569fb3-c67e-4525-8b0d-38b8a7f9d06f	2026-q4	2026 Q4	本季度最想感谢的人	2026-12-28 09:18:37.863	voting	{"anonymous": false, "maxVotesPerUser": 1}	2026-12-14 09:18:37.863	2026-12-14 09:18:37.929	2026-12-14 09:18:37.929
\.


--
-- Data for Name: honor_results; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.honor_results (id, period_id, award, user_id, quote, story, tags, featured, created_at) FROM stdin;
\.


--
-- Data for Name: honor_votes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.honor_votes (id, period_id, candidate_user_id, voter_id, created_at) FROM stdin;
\.


--
-- Data for Name: kbar_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.kbar_members (id, kbar_id, user_id, role, created_at) FROM stdin;
\.


--
-- Data for Name: kbar_posts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.kbar_posts (id, kbar_id, author_id, body, like_count, status, pinned, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: kbars; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.kbars (id, name, icon, description, owner_id, member_count, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: media_assets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.media_assets (id, owner_id, key, mime, size, width, height, status, variants, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: news; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.news (id, category, title, summary, body, cover_key, author_id, status, pinned, featured, source, schedule_at, published_at, archived_at, view_count, like_count, tags, version, created_at, updated_at, deleted_at) FROM stdin;
d187eac4-ef2c-4702-ad12-460f4e79bb63	company	桃花岛社区正式上线：把半岛的故事，写在一起	从今天起，新闻、相册、视频、知识与活动，都在一个地方相遇。	[{"text": "经过数月的筹备，桃花岛社区今天正式与大家见面。", "type": "paragraph"}, {"text": "这里不是又一个工作系统，而是一块属于半岛人的文化自留地：记录值得记住的时刻，也让彼此被看见。", "type": "paragraph"}, {"text": "岛上有什么", "type": "heading"}, {"text": "半岛要闻、光影相册、视频与直播、节日关怀、知识库，以及正在生长的论坛与问答。", "type": "paragraph"}]	\N	485ccab6-382e-47b7-8673-3bbe1fec9f2a	published	t	t	\N	\N	2026-12-14 09:18:37.863	\N	128	0	{上线,社区}	1	2026-12-14 09:18:37.868	2026-12-14 09:18:37.868	\N
28ce7c77-f5e7-425c-ab0c-9ce6d878d502	culture	一封写给半岛人的信：我们为什么做桃花岛	技术让距离变短，文化让人心靠近。	[{"text": "我们相信，一家公司的温度，藏在那些没有被 KPI 记录的时刻里。", "type": "paragraph"}, {"text": "桃花岛想做的，是给这些时刻一个安放的位置。", "type": "paragraph"}]	\N	5b97b7aa-cd77-4b72-b11e-71296187b3cf	published	f	t	\N	\N	2026-12-13 09:18:37.863	\N	86	0	{文化}	1	2026-12-14 09:18:37.871	2026-12-14 09:18:37.871	\N
aff03225-03dc-4329-a6a6-8fa62841b515	company	十二月员工关怀计划：冬日里的一杯热饮	本月起，关怀中心新增冬日热饮与加班餐。	[{"text": "详情请前往「关怀中心」查看并领取。", "type": "paragraph"}]	\N	485ccab6-382e-47b7-8673-3bbe1fec9f2a	published	f	f	\N	\N	2026-12-12 09:18:37.863	\N	54	0	{关怀}	1	2026-12-14 09:18:37.872	2026-12-14 09:18:37.872	\N
\.


--
-- Data for Name: news_share_links; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.news_share_links (id, news_id, token, channel, created_by, expires_at, revoked_at, created_at) FROM stdin;
\.


--
-- Data for Name: notification_preferences; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notification_preferences (id, user_id, type, enabled, quiet_start, quiet_end, updated_at) FROM stdin;
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notifications (id, user_id, type, title, body, link, channel, dedupe_key, template_version, read_at, created_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: outbox; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.outbox (id, event_type, payload, status, retry_count, next_retry_at, last_error, created_at, processed_at) FROM stdin;
a250c001-3c38-4674-b8b2-1cd1fd0ec23f	activity.joined	{"data": {"clubId": "b91450ee-b51c-406a-a2b0-fb80fba439bf", "status": "joined", "userId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "signupId": "7b543375-c20e-470a-861e-2817bb2fd0d6", "activityId": "cdadf35d-9039-4f3e-a81c-c386d58c15eb", "signupCreatedAt": "2026-12-14T09:37:51.514Z"}, "actorId": "485ccab6-382e-47b7-8673-3bbe1fec9f2a", "eventId": "4fc1480b-5425-4049-ad8e-37cd8edce2a0", "version": 1, "eventType": "activity.joined", "occurredAt": "2026-12-14T09:37:51.517Z"}	pending	0	\N	\N	2026-12-14 09:37:51.518	\N
6b3dee24-7ed5-4132-826b-4feed9e92285	festival.claimed	{"data": {"userId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "claimId": "e4f5652c-3276-4b59-bc55-0b667b7315d9", "claimedAt": "2026-12-14T09:50:49.396Z", "festivalId": "4edadc92-09bc-429c-b82b-ebd6264bf20c"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "45febf34-62c7-45e6-8472-a8249087f5c2", "version": 1, "eventType": "festival.claimed", "occurredAt": "2026-12-14T09:50:49.399Z"}	pending	0	\N	\N	2026-12-14 09:50:49.4	\N
3fe24d3b-c423-4d59-9d75-62313ec224e9	admin.settings.updated	{"data": {"key": "ai.config", "version": 1, "effectiveAt": "2026-12-14T14:40:18.549Z"}, "actorId": "5b97b7aa-cd77-4b72-b11e-71296187b3cf", "eventId": "3df66657-2444-4473-b3fd-ccb806c95819", "version": 1, "eventType": "admin.settings.updated", "occurredAt": "2026-12-14T14:40:18.553Z"}	pending	0	\N	\N	2026-12-14 14:40:18.554	\N
\.


--
-- Data for Name: photos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.photos (id, album_id, caption, media_id, sort, created_at, deleted_at) FROM stdin;
9d94e02f-164a-44f2-a8ce-aa8900f393cb	13964267-c6f2-4d93-8190-48f615e177d3	出发前的合影	\N	1	2026-12-14 09:18:37.877	\N
bed66c16-213f-4e43-bde9-b431b94c8a4f	13964267-c6f2-4d93-8190-48f615e177d3	海边的傍晚	\N	2	2026-12-14 09:18:37.877	\N
64f1a545-f212-451d-9bb6-47b97c4df016	13964267-c6f2-4d93-8190-48f615e177d3	篝火旁的故事	\N	3	2026-12-14 09:18:37.877	\N
\.


--
-- Data for Name: points_adjustments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.points_adjustments (id, user_id, points, reason, status, requested_by, reviewed_by, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: points_daily_counters; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.points_daily_counters (id, user_id, date, event_type, count, points) FROM stdin;
\.


--
-- Data for Name: points_ledger; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.points_ledger (id, user_id, event_type, event_id, points, rule_version, meta, created_at) FROM stdin;
\.


--
-- Data for Name: points_rules; Type: TABLE DATA; Schema: public; Owner: -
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
-- Data for Name: poll_options; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.poll_options (id, poll_id, text, sort, vote_count) FROM stdin;
5e74c10a-d8e4-435c-9538-51dd68cc2a7e	c7b3b3dd-fe27-450d-a3e2-4878b6256214	户外运动	1	0
cff69c19-d6e4-4801-b29d-b9f4c59e89e6	c7b3b3dd-fe27-450d-a3e2-4878b6256214	手作体验	2	0
9a287702-be02-4257-b779-6f52ca71afc0	c7b3b3dd-fe27-450d-a3e2-4878b6256214	City Walk	3	0
63334843-a5d9-4d53-a51d-eee0618aeaa1	c7b3b3dd-fe27-450d-a3e2-4878b6256214	主题聚餐	4	0
\.


--
-- Data for Name: poll_votes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.poll_votes (id, poll_id, option_id, user_id, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: polls; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.polls (id, title, description, multi, kind, anonymous, allow_revote, end_at, status, author_id, closed_at, created_at, updated_at, deleted_at) FROM stdin;
c7b3b3dd-fe27-450d-a3e2-4878b6256214	你更喜欢哪种团建形式？	帮助我们把下一次相聚安排得更好。	f	poll	f	t	\N	published	485ccab6-382e-47b7-8673-3bbe1fec9f2a	\N	2026-12-14 09:18:37.92	2026-12-14 09:18:37.92	\N
\.


--
-- Data for Name: questions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.questions (id, title, body, author_id, tags, solved, accepted_answer_id, view_count, answer_count, status, reject_reason, reviewed_at, accepted_at, last_answered_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: reactions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.reactions (id, target_type, target_id, user_id, kind, created_at) FROM stdin;
\.


--
-- Data for Name: resource_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.resource_requests (id, resource_id, requester_id, status, message, confirmed_at, handled_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: resources; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.resources (id, title, kind, description, owner_id, status, want, media_id, completed_at, offline_at, created_at, updated_at, deleted_at) FROM stdin;
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (id, code, name, permissions, version, created_at, updated_at) FROM stdin;
bd22980a-2244-48cc-9804-633baea983cd	employee	employee	["home.view", "home.ai.ask", "news.read", "albums.read", "albums.create", "albums.upload", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke"]	1	2026-12-14 09:18:37.763	2026-12-14 09:18:37.763
c5a7c6a9-58e4-4352-9e84-7c0b1d5ef1f1	reviewer	reviewer	["home.view", "home.ai.ask", "news.read", "albums.read", "albums.create", "albums.upload", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.audit.read", "forum.post.moderate", "qa.moderate", "kbars.moderate", "ceo.moderate"]	1	2026-12-14 09:18:37.768	2026-12-14 09:18:37.768
0183f792-61b7-48f1-810b-b714d19da40c	admin	admin	["home.view", "home.ai.ask", "news.read", "albums.read", "albums.create", "albums.upload", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.audit.read", "forum.post.moderate", "qa.moderate", "kbars.moderate", "ceo.moderate", "auth.session.read", "auth.session.revoke", "admin.access", "admin.overview.read", "admin.review.read", "admin.review.act", "admin.members.read", "admin.members.role.write", "admin.roles.read", "admin.roles.write", "admin.audit.read", "admin.settings.read", "admin.settings.write", "admin.home.write", "admin.care.write", "admin.honor.write", "admin.review.config.write", "home.view", "home.ai.ask", "home.config.read", "home.config.write", "news.read", "news.publish", "news.manage", "news.delete", "news.stats.read", "albums.read", "albums.create", "albums.upload", "albums.manage", "albums.delete", "videos.read", "videos.reserve", "videos.manage", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.moderate", "forum.post.delete.own", "forum.post.delete.any", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "qa.moderate", "docs.read", "docs.create", "docs.update", "docs.publish", "docs.delete", "docs.feedback.write", "search.read", "search.suggest", "search.admin.reindex", "notifications.read", "notifications.preference.write", "notifications.admin.replay", "cards.read", "cards.issue", "cards.redeem", "cards.manage", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "care.manage", "honor.read", "honor.vote", "honor.manage", "festival.read", "festival.claim", "festival.blessing.create", "festival.manage", "files.upload", "ai.ask", "points.read", "clubs.read", "clubs.join", "clubs.manage", "clubs.activity.manage", "clubs.roster.read", "clubs.roster.export", "clubs.checkin", "polls.read", "polls.create", "polls.vote", "polls.manage", "polls.close", "polls.results.read", "points.ledger.read.self", "points.ranking.read", "points.manage", "points.adjust", "ai.history.read", "ai.feedback.write", "ai.admin.corpus.read", "ai.admin.corpus.reindex", "ai.admin.eval", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "kbars.moderate", "ceo.read", "resources.read", "resources.create", "resources.request", "resources.manage", "game.read", "game.play", "game.manage", "apps.read", "apps.manage"]	1	2026-12-14 09:18:37.77	2026-12-14 09:18:37.77
e645f9ac-c50a-4c8f-aeea-4b99d83b57dd	ceo	ceo	["home.view", "home.ai.ask", "news.read", "albums.read", "albums.create", "albums.upload", "videos.read", "videos.reserve", "forum.read", "forum.post.create", "forum.comment.create", "forum.comment.delete.own", "forum.post.delete.own", "qa.read", "qa.question.create", "qa.answer.create", "qa.answer.vote", "qa.answer.accept", "qa.question.delete.own", "docs.read", "docs.feedback.write", "search.read", "search.suggest", "notifications.read", "notifications.preference.write", "cards.read", "cards.issue", "care.read", "care.wish.create", "care.coffee.send", "care.package.claim", "honor.read", "honor.vote", "festival.read", "festival.claim", "festival.blessing.create", "files.upload", "ai.ask", "ai.history.read", "ai.feedback.write", "points.read", "points.ledger.read.self", "points.ranking.read", "clubs.read", "clubs.join", "polls.read", "polls.vote", "polls.results.read", "kbars.read", "kbars.join", "kbars.post.create", "kbars.post.delete.own", "ceo.read", "ceo.message.create", "resources.read", "resources.create", "resources.request", "game.read", "game.play", "apps.read", "auth.session.read", "auth.session.revoke", "ceo.read", "ceo.reply", "ceo.moderate"]	1	2026-12-14 09:18:37.772	2026-12-14 09:18:37.772
\.


--
-- Data for Name: search_queries; Type: TABLE DATA; Schema: public; Owner: -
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
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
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
95d9da28-ced5-4d93-b8bc-e790f8a8138a	5b97b7aa-cd77-4b72-b11e-71296187b3cf	849f7a75eeb7069d7d7bb9d949a40ef57ce4275dfee4a24044a4105b24e908a8	f5c2e6cf-abdf-4b51-a15e-bdd3e954cf02	2026-12-21 15:08:33.261	127.0.0.1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0	\N	\N	2026-12-14 15:08:33.261	2026-12-14 15:08:33.263
\.


--
-- Data for Name: user_permissions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_permissions (id, user_id, permission, granted_by, created_at) FROM stdin;
\.


--
-- Data for Name: user_points; Type: TABLE DATA; Schema: public; Owner: -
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
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, wecom_user_id, employee_no, name, dept_id, title, role, hire_date, birthday, birthday_visible, avatar_key, status, last_login_at, created_at, updated_at, deleted_at, username, password_hash) FROM stdin;
5591426b-bd98-48a0-98a7-8e1ebc646f3b	chen.yu	BD0002	陈屿	73062541-5f33-4181-a166-f7c18ae4e0a7	首席执行官	ceo	2019-06-18 00:00:00	\N	t	\N	active	\N	2026-12-14 09:18:37.785	2026-12-14 09:18:37.785	\N	\N	\N
a629dcb2-87ba-423b-89b3-998a91a9b240	xu.nian	BD0022	许念	429187a0-05be-496c-b560-e9fec615acb1	前端工程师	employee	2023-07-10 00:00:00	1996-12-03 00:00:00	t	\N	active	\N	2026-12-14 09:18:37.793	2026-12-14 09:18:37.793	\N	\N	\N
e9f29757-2a55-4666-ae25-9c523b173fe7	zhou.jing	BD0023	周景	429187a0-05be-496c-b560-e9fec615acb1	后端工程师	employee	2022-11-01 00:00:00	\N	t	\N	active	\N	2026-12-14 09:18:37.796	2026-12-14 09:18:37.796	\N	\N	\N
8bcf9494-638e-4a30-a6b5-9746da46f2ac	he.wanqing	BD0024	何晚晴	5f53a61a-71d2-4a22-a390-bc8eb4ecb898	视觉设计师	employee	2023-03-06 00:00:00	1995-01-16 00:00:00	t	\N	active	\N	2026-12-14 09:18:37.799	2026-12-14 09:18:37.799	\N	\N	\N
d26286d5-0323-4712-a451-f730e48308cd	song.chi	BD0025	宋迟	8f749587-676a-4a28-af96-32c17f3bdfba	客户成功经理	employee	2021-09-13 00:00:00	1993-11-25 00:00:00	t	\N	active	\N	2026-12-14 09:18:37.803	2026-12-14 09:18:37.803	\N	\N	\N
5b97b7aa-cd77-4b72-b11e-71296187b3cf	lin.zhiwei	BD0001	管理员	73062541-5f33-4181-a166-f7c18ae4e0a7	平台管理员	admin	2020-03-02 00:00:00	\N	t	\N	active	2026-12-14 15:08:33.264	2026-12-14 09:18:37.774	2026-12-14 15:08:33.265	\N	admin	scrypt$7486ed1c3cc702fa508b9ddfe8ec90a4$4dd4cd3cd7821a63065ffc4698dc7cb4abd1438af40ae99e87a4c5cce07cee33dcaf9cb25457beedaa1253ec9183438aa3a4c8fcc577d8d74f4fd119abc5bc14
485ccab6-382e-47b7-8673-3bbe1fec9f2a	su.wan	BD0011	苏晚	56d0f7cb-0ad9-4e9a-ac4e-f71a56a24617	文化运营	reviewer	2021-04-12 00:00:00	1994-05-20 00:00:00	t	\N	active	2026-12-14 09:37:51.466	2026-12-14 09:18:37.787	2026-12-14 09:37:51.467	\N	\N	\N
dc264dee-bdd7-4a72-951c-d38bd10562b5	gu.qinghe	BD0021	顾清和	f7f5c228-b317-4021-b983-d2e94bc405da	品牌经理	employee	2022-02-21 00:00:00	1992-09-08 00:00:00	t	\N	active	2026-12-14 14:40:56.737	2026-12-14 09:18:37.79	2026-12-14 14:40:56.738	\N	\N	\N
\.


--
-- Data for Name: video_callback_events; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.video_callback_events (id, video_id, event_type, payload, created_at) FROM stdin;
\.


--
-- Data for Name: video_reservations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.video_reservations (id, video_id, user_id, created_at) FROM stdin;
\.


--
-- Data for Name: videos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.videos (id, kind, title, description, host_id, cover_key, stream_url, playback_url, start_at, end_at, duration, viewers, status, playback_status, transcode_status, reservation_count, published_at, archived_at, version, created_at, updated_at, deleted_at) FROM stdin;
7a40afd7-87da-426b-8588-8fd0700d3b69	recorded	半岛年度回顾 · 2026	这一年，我们一起走过的路。	\N	\N	\N	\N	\N	\N	186	240	published	none	none	0	2026-12-14 09:18:37.863	\N	1	2026-12-14 09:18:37.885	2026-12-14 09:18:37.885	\N
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: activities activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);


--
-- Name: activity_checkins activity_checkins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_checkins
    ADD CONSTRAINT activity_checkins_pkey PRIMARY KEY (id);


--
-- Name: activity_signups activity_signups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_signups
    ADD CONSTRAINT activity_signups_pkey PRIMARY KEY (id);


--
-- Name: admin_setting_approvals admin_setting_approvals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_setting_approvals
    ADD CONSTRAINT admin_setting_approvals_pkey PRIMARY KEY (id);


--
-- Name: admin_setting_versions admin_setting_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_setting_versions
    ADD CONSTRAINT admin_setting_versions_pkey PRIMARY KEY (id);


--
-- Name: admin_settings admin_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_settings
    ADD CONSTRAINT admin_settings_pkey PRIMARY KEY (id);


--
-- Name: ai_chunks ai_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_chunks
    ADD CONSTRAINT ai_chunks_pkey PRIMARY KEY (id);


--
-- Name: ai_citations ai_citations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_citations
    ADD CONSTRAINT ai_citations_pkey PRIMARY KEY (id);


--
-- Name: ai_conversations ai_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_conversations
    ADD CONSTRAINT ai_conversations_pkey PRIMARY KEY (id);


--
-- Name: ai_eval_cases ai_eval_cases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_eval_cases
    ADD CONSTRAINT ai_eval_cases_pkey PRIMARY KEY (id);


--
-- Name: ai_eval_runs ai_eval_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_eval_runs
    ADD CONSTRAINT ai_eval_runs_pkey PRIMARY KEY (id);


--
-- Name: ai_feedback ai_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_feedback
    ADD CONSTRAINT ai_feedback_pkey PRIMARY KEY (id);


--
-- Name: ai_messages ai_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_messages
    ADD CONSTRAINT ai_messages_pkey PRIMARY KEY (id);


--
-- Name: albums albums_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.albums
    ADD CONSTRAINT albums_pkey PRIMARY KEY (id);


--
-- Name: anniversary_events anniversary_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anniversary_events
    ADD CONSTRAINT anniversary_events_pkey PRIMARY KEY (id);


--
-- Name: anniversary_wishes anniversary_wishes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anniversary_wishes
    ADD CONSTRAINT anniversary_wishes_pkey PRIMARY KEY (id);


--
-- Name: answer_votes answer_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_votes
    ADD CONSTRAINT answer_votes_pkey PRIMARY KEY (id);


--
-- Name: answers answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answers
    ADD CONSTRAINT answers_pkey PRIMARY KEY (id);


--
-- Name: app_grants app_grants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_grants
    ADD CONSTRAINT app_grants_pkey PRIMARY KEY (id);


--
-- Name: apps apps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.apps
    ADD CONSTRAINT apps_pkey PRIMARY KEY (id);


--
-- Name: attachments attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: card_redemptions card_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_redemptions
    ADD CONSTRAINT card_redemptions_pkey PRIMARY KEY (id);


--
-- Name: card_themes card_themes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.card_themes
    ADD CONSTRAINT card_themes_pkey PRIMARY KEY (id);


--
-- Name: cards cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_pkey PRIMARY KEY (id);


--
-- Name: care_claims care_claims_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.care_claims
    ADD CONSTRAINT care_claims_pkey PRIMARY KEY (id);


--
-- Name: care_packages care_packages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.care_packages
    ADD CONSTRAINT care_packages_pkey PRIMARY KEY (id);


--
-- Name: ceo_messages ceo_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ceo_messages
    ADD CONSTRAINT ceo_messages_pkey PRIMARY KEY (id);


--
-- Name: ceo_replies ceo_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ceo_replies
    ADD CONSTRAINT ceo_replies_pkey PRIMARY KEY (id);


--
-- Name: club_members club_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.club_members
    ADD CONSTRAINT club_members_pkey PRIMARY KEY (id);


--
-- Name: clubs clubs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clubs
    ADD CONSTRAINT clubs_pkey PRIMARY KEY (id);


--
-- Name: coffee_gifts coffee_gifts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coffee_gifts
    ADD CONSTRAINT coffee_gifts_pkey PRIMARY KEY (id);


--
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);


--
-- Name: content_reviews content_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_reviews
    ADD CONSTRAINT content_reviews_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: directory_sync_runs directory_sync_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.directory_sync_runs
    ADD CONSTRAINT directory_sync_runs_pkey PRIMARY KEY (id);


--
-- Name: doc_feedback doc_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doc_feedback
    ADD CONSTRAINT doc_feedback_pkey PRIMARY KEY (id);


--
-- Name: doc_versions doc_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doc_versions
    ADD CONSTRAINT doc_versions_pkey PRIMARY KEY (id);


--
-- Name: docs docs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.docs
    ADD CONSTRAINT docs_pkey PRIMARY KEY (id);


--
-- Name: festival_blessings festival_blessings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.festival_blessings
    ADD CONSTRAINT festival_blessings_pkey PRIMARY KEY (id);


--
-- Name: festival_claims festival_claims_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.festival_claims
    ADD CONSTRAINT festival_claims_pkey PRIMARY KEY (id);


--
-- Name: festivals festivals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.festivals
    ADD CONSTRAINT festivals_pkey PRIMARY KEY (id);


--
-- Name: forum_posts forum_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_posts
    ADD CONSTRAINT forum_posts_pkey PRIMARY KEY (id);


--
-- Name: game_attempts game_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_attempts
    ADD CONSTRAINT game_attempts_pkey PRIMARY KEY (id);


--
-- Name: game_questions game_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_questions
    ADD CONSTRAINT game_questions_pkey PRIMARY KEY (id);


--
-- Name: honor_candidates honor_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.honor_candidates
    ADD CONSTRAINT honor_candidates_pkey PRIMARY KEY (id);


--
-- Name: honor_periods honor_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.honor_periods
    ADD CONSTRAINT honor_periods_pkey PRIMARY KEY (id);


--
-- Name: honor_results honor_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.honor_results
    ADD CONSTRAINT honor_results_pkey PRIMARY KEY (id);


--
-- Name: honor_votes honor_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.honor_votes
    ADD CONSTRAINT honor_votes_pkey PRIMARY KEY (id);


--
-- Name: kbar_members kbar_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kbar_members
    ADD CONSTRAINT kbar_members_pkey PRIMARY KEY (id);


--
-- Name: kbar_posts kbar_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kbar_posts
    ADD CONSTRAINT kbar_posts_pkey PRIMARY KEY (id);


--
-- Name: kbars kbars_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kbars
    ADD CONSTRAINT kbars_pkey PRIMARY KEY (id);


--
-- Name: media_assets media_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);


--
-- Name: news news_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news
    ADD CONSTRAINT news_pkey PRIMARY KEY (id);


--
-- Name: news_share_links news_share_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_share_links
    ADD CONSTRAINT news_share_links_pkey PRIMARY KEY (id);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: outbox outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox
    ADD CONSTRAINT outbox_pkey PRIMARY KEY (id);


--
-- Name: photos photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);


--
-- Name: points_adjustments points_adjustments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_adjustments
    ADD CONSTRAINT points_adjustments_pkey PRIMARY KEY (id);


--
-- Name: points_daily_counters points_daily_counters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_daily_counters
    ADD CONSTRAINT points_daily_counters_pkey PRIMARY KEY (id);


--
-- Name: points_ledger points_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_ledger
    ADD CONSTRAINT points_ledger_pkey PRIMARY KEY (id);


--
-- Name: points_rules points_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_rules
    ADD CONSTRAINT points_rules_pkey PRIMARY KEY (id);


--
-- Name: poll_options poll_options_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.poll_options
    ADD CONSTRAINT poll_options_pkey PRIMARY KEY (id);


--
-- Name: poll_votes poll_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.poll_votes
    ADD CONSTRAINT poll_votes_pkey PRIMARY KEY (id);


--
-- Name: polls polls_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.polls
    ADD CONSTRAINT polls_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: reactions reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reactions
    ADD CONSTRAINT reactions_pkey PRIMARY KEY (id);


--
-- Name: resource_requests resource_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resource_requests
    ADD CONSTRAINT resource_requests_pkey PRIMARY KEY (id);


--
-- Name: resources resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resources
    ADD CONSTRAINT resources_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: search_queries search_queries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.search_queries
    ADD CONSTRAINT search_queries_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: user_permissions user_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);


--
-- Name: user_points user_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_points
    ADD CONSTRAINT user_points_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: video_callback_events video_callback_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_callback_events
    ADD CONSTRAINT video_callback_events_pkey PRIMARY KEY (id);


--
-- Name: video_reservations video_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_reservations
    ADD CONSTRAINT video_reservations_pkey PRIMARY KEY (id);


--
-- Name: videos videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.videos
    ADD CONSTRAINT videos_pkey PRIMARY KEY (id);


--
-- Name: activities_club_id_start_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activities_club_id_start_at_idx ON public.activities USING btree (club_id, start_at);


--
-- Name: activities_status_start_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activities_status_start_at_idx ON public.activities USING btree (status, start_at);


--
-- Name: activity_checkins_activity_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX activity_checkins_activity_id_user_id_key ON public.activity_checkins USING btree (activity_id, user_id);


--
-- Name: activity_signups_activity_id_status_signup_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activity_signups_activity_id_status_signup_at_idx ON public.activity_signups USING btree (activity_id, status, signup_at);


--
-- Name: activity_signups_activity_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX activity_signups_activity_id_user_id_key ON public.activity_signups USING btree (activity_id, user_id);


--
-- Name: admin_setting_versions_key_version_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX admin_setting_versions_key_version_key ON public.admin_setting_versions USING btree (key, version);


--
-- Name: admin_settings_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX admin_settings_key_key ON public.admin_settings USING btree (key);


--
-- Name: ai_chunks_source_type_source_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_chunks_source_type_source_id_idx ON public.ai_chunks USING btree (source_type, source_id);


--
-- Name: ai_citations_message_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_citations_message_id_idx ON public.ai_citations USING btree (message_id);


--
-- Name: ai_conversations_user_id_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_conversations_user_id_updated_at_idx ON public.ai_conversations USING btree (user_id, updated_at);


--
-- Name: ai_feedback_message_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ai_feedback_message_id_user_id_key ON public.ai_feedback USING btree (message_id, user_id);


--
-- Name: ai_messages_conversation_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_messages_conversation_id_created_at_idx ON public.ai_messages USING btree (conversation_id, created_at);


--
-- Name: albums_owner_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX albums_owner_id_idx ON public.albums USING btree (owner_id);


--
-- Name: albums_visibility_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX albums_visibility_created_at_idx ON public.albums USING btree (visibility, created_at);


--
-- Name: anniversary_events_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX anniversary_events_date_idx ON public.anniversary_events USING btree (date);


--
-- Name: anniversary_events_user_id_date_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX anniversary_events_user_id_date_key ON public.anniversary_events USING btree (user_id, date);


--
-- Name: anniversary_wishes_event_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX anniversary_wishes_event_id_created_at_idx ON public.anniversary_wishes USING btree (event_id, created_at);


--
-- Name: answer_votes_answer_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX answer_votes_answer_id_user_id_key ON public.answer_votes USING btree (answer_id, user_id);


--
-- Name: answers_author_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX answers_author_id_idx ON public.answers USING btree (author_id);


--
-- Name: answers_question_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX answers_question_id_created_at_idx ON public.answers USING btree (question_id, created_at);


--
-- Name: app_grants_app_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX app_grants_app_id_idx ON public.app_grants USING btree (app_id);


--
-- Name: attachments_owner_type_owner_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attachments_owner_type_owner_id_idx ON public.attachments USING btree (owner_type, owner_id);


--
-- Name: audit_logs_actor_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_actor_id_created_at_idx ON public.audit_logs USING btree (actor_id, created_at);


--
-- Name: audit_logs_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_created_at_idx ON public.audit_logs USING btree (created_at);


--
-- Name: audit_logs_target_type_target_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_target_type_target_id_idx ON public.audit_logs USING btree (target_type, target_id);


--
-- Name: card_redemptions_card_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX card_redemptions_card_id_key ON public.card_redemptions USING btree (card_id);


--
-- Name: card_themes_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX card_themes_code_key ON public.card_themes USING btree (code);


--
-- Name: cards_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cards_code_key ON public.cards USING btree (code);


--
-- Name: cards_from_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cards_from_user_id_created_at_idx ON public.cards USING btree (from_user_id, created_at);


--
-- Name: cards_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cards_status_idx ON public.cards USING btree (status);


--
-- Name: cards_to_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cards_to_user_id_created_at_idx ON public.cards USING btree (to_user_id, created_at);


--
-- Name: care_claims_user_id_package_id_date_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX care_claims_user_id_package_id_date_key ON public.care_claims USING btree (user_id, package_id, date);


--
-- Name: ceo_messages_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ceo_messages_status_created_at_idx ON public.ceo_messages USING btree (status, created_at);


--
-- Name: ceo_replies_message_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ceo_replies_message_id_key ON public.ceo_replies USING btree (message_id);


--
-- Name: club_members_club_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX club_members_club_id_user_id_key ON public.club_members USING btree (club_id, user_id);


--
-- Name: club_members_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX club_members_user_id_idx ON public.club_members USING btree (user_id);


--
-- Name: coffee_gifts_event_id_from_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX coffee_gifts_event_id_from_user_id_key ON public.coffee_gifts USING btree (event_id, from_user_id);


--
-- Name: comments_post_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comments_post_id_created_at_idx ON public.comments USING btree (post_id, created_at);


--
-- Name: content_reviews_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_reviews_status_created_at_idx ON public.content_reviews USING btree (status, created_at);


--
-- Name: content_reviews_target_type_target_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX content_reviews_target_type_target_id_key ON public.content_reviews USING btree (target_type, target_id);


--
-- Name: departments_parentId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "departments_parentId_idx" ON public.departments USING btree ("parentId");


--
-- Name: departments_wecomDeptId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "departments_wecomDeptId_key" ON public.departments USING btree ("wecomDeptId");


--
-- Name: doc_feedback_doc_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX doc_feedback_doc_id_user_id_key ON public.doc_feedback USING btree (doc_id, user_id);


--
-- Name: doc_versions_doc_id_version_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX doc_versions_doc_id_version_key ON public.doc_versions USING btree (doc_id, version);


--
-- Name: docs_category_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX docs_category_status_idx ON public.docs USING btree (category, status);


--
-- Name: docs_visibility_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX docs_visibility_updated_at_idx ON public.docs USING btree (visibility, updated_at);


--
-- Name: festival_blessings_festival_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX festival_blessings_festival_id_created_at_idx ON public.festival_blessings USING btree (festival_id, created_at);


--
-- Name: festival_blessings_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX festival_blessings_user_id_idx ON public.festival_blessings USING btree (user_id);


--
-- Name: festival_claims_festival_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX festival_claims_festival_id_user_id_key ON public.festival_claims USING btree (festival_id, user_id);


--
-- Name: festivals_status_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX festivals_status_date_idx ON public.festivals USING btree (status, date);


--
-- Name: forum_posts_author_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX forum_posts_author_id_idx ON public.forum_posts USING btree (author_id);


--
-- Name: forum_posts_board_published_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX forum_posts_board_published_at_idx ON public.forum_posts USING btree (board, published_at);


--
-- Name: forum_posts_status_published_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX forum_posts_status_published_at_idx ON public.forum_posts USING btree (status, published_at);


--
-- Name: game_attempts_user_id_submitted_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX game_attempts_user_id_submitted_at_idx ON public.game_attempts USING btree (user_id, submitted_at);


--
-- Name: honor_candidates_period_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX honor_candidates_period_id_user_id_key ON public.honor_candidates USING btree (period_id, user_id);


--
-- Name: honor_periods_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX honor_periods_code_key ON public.honor_periods USING btree (code);


--
-- Name: honor_results_period_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX honor_results_period_id_idx ON public.honor_results USING btree (period_id);


--
-- Name: honor_votes_period_id_candidate_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX honor_votes_period_id_candidate_user_id_idx ON public.honor_votes USING btree (period_id, candidate_user_id);


--
-- Name: honor_votes_period_id_voter_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX honor_votes_period_id_voter_id_key ON public.honor_votes USING btree (period_id, voter_id);


--
-- Name: kbar_members_kbar_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX kbar_members_kbar_id_user_id_key ON public.kbar_members USING btree (kbar_id, user_id);


--
-- Name: kbar_members_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kbar_members_user_id_idx ON public.kbar_members USING btree (user_id);


--
-- Name: kbar_posts_kbar_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kbar_posts_kbar_id_created_at_idx ON public.kbar_posts USING btree (kbar_id, created_at);


--
-- Name: media_assets_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX media_assets_key_key ON public.media_assets USING btree (key);


--
-- Name: media_assets_owner_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX media_assets_owner_id_idx ON public.media_assets USING btree (owner_id);


--
-- Name: news_category_published_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_category_published_at_idx ON public.news USING btree (category, published_at);


--
-- Name: news_pinned_published_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_pinned_published_at_idx ON public.news USING btree (pinned, published_at);


--
-- Name: news_share_links_news_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_share_links_news_id_idx ON public.news_share_links USING btree (news_id);


--
-- Name: news_share_links_token_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX news_share_links_token_key ON public.news_share_links USING btree (token);


--
-- Name: news_status_published_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_status_published_at_idx ON public.news USING btree (status, published_at);


--
-- Name: notification_preferences_user_id_type_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX notification_preferences_user_id_type_key ON public.notification_preferences USING btree (user_id, type);


--
-- Name: notifications_dedupe_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX notifications_dedupe_key_key ON public.notifications USING btree (dedupe_key);


--
-- Name: notifications_user_id_read_at_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_user_id_read_at_created_at_idx ON public.notifications USING btree (user_id, read_at, created_at);


--
-- Name: outbox_status_next_retry_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX outbox_status_next_retry_at_idx ON public.outbox USING btree (status, next_retry_at);


--
-- Name: photos_album_id_sort_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX photos_album_id_sort_idx ON public.photos USING btree (album_id, sort);


--
-- Name: points_adjustments_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX points_adjustments_status_created_at_idx ON public.points_adjustments USING btree (status, created_at);


--
-- Name: points_daily_counters_user_id_date_event_type_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX points_daily_counters_user_id_date_event_type_key ON public.points_daily_counters USING btree (user_id, date, event_type);


--
-- Name: points_ledger_event_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX points_ledger_event_id_key ON public.points_ledger USING btree (event_id);


--
-- Name: points_ledger_event_type_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX points_ledger_event_type_created_at_idx ON public.points_ledger USING btree (event_type, created_at);


--
-- Name: points_ledger_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX points_ledger_user_id_created_at_idx ON public.points_ledger USING btree (user_id, created_at);


--
-- Name: points_rules_event_type_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX points_rules_event_type_key ON public.points_rules USING btree (event_type);


--
-- Name: poll_options_poll_id_sort_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX poll_options_poll_id_sort_idx ON public.poll_options USING btree (poll_id, sort);


--
-- Name: poll_votes_poll_id_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX poll_votes_poll_id_user_id_idx ON public.poll_votes USING btree (poll_id, user_id);


--
-- Name: poll_votes_poll_id_user_id_option_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX poll_votes_poll_id_user_id_option_id_key ON public.poll_votes USING btree (poll_id, user_id, option_id);


--
-- Name: polls_status_end_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX polls_status_end_at_idx ON public.polls USING btree (status, end_at);


--
-- Name: questions_solved_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX questions_solved_created_at_idx ON public.questions USING btree (solved, created_at);


--
-- Name: questions_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX questions_status_created_at_idx ON public.questions USING btree (status, created_at);


--
-- Name: reactions_target_type_target_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reactions_target_type_target_id_idx ON public.reactions USING btree (target_type, target_id);


--
-- Name: reactions_target_type_target_id_user_id_kind_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX reactions_target_type_target_id_user_id_kind_key ON public.reactions USING btree (target_type, target_id, user_id, kind);


--
-- Name: resource_requests_requester_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX resource_requests_requester_id_idx ON public.resource_requests USING btree (requester_id);


--
-- Name: resource_requests_resource_id_requester_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX resource_requests_resource_id_requester_id_key ON public.resource_requests USING btree (resource_id, requester_id);


--
-- Name: resources_kind_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX resources_kind_status_created_at_idx ON public.resources USING btree (kind, status, created_at);


--
-- Name: resources_owner_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX resources_owner_id_idx ON public.resources USING btree (owner_id);


--
-- Name: roles_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX roles_code_key ON public.roles USING btree (code);


--
-- Name: search_queries_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX search_queries_created_at_idx ON public.search_queries USING btree (created_at);


--
-- Name: sessions_family_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_family_id_idx ON public.sessions USING btree (family_id);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_user_id_idx ON public.sessions USING btree (user_id);


--
-- Name: user_permissions_permission_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_permissions_permission_idx ON public.user_permissions USING btree (permission);


--
-- Name: user_permissions_user_id_permission_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_permissions_user_id_permission_key ON public.user_permissions USING btree (user_id, permission);


--
-- Name: user_points_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_points_user_id_key ON public.user_points USING btree (user_id);


--
-- Name: users_dept_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_dept_id_idx ON public.users USING btree (dept_id);


--
-- Name: users_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_status_idx ON public.users USING btree (status);


--
-- Name: users_username_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_username_key ON public.users USING btree (username);


--
-- Name: users_wecom_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_wecom_user_id_key ON public.users USING btree (wecom_user_id);


--
-- Name: video_callback_events_video_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_callback_events_video_id_idx ON public.video_callback_events USING btree (video_id);


--
-- Name: video_reservations_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_reservations_user_id_idx ON public.video_reservations USING btree (user_id);


--
-- Name: video_reservations_video_id_user_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX video_reservations_video_id_user_id_key ON public.video_reservations USING btree (video_id, user_id);


--
-- Name: videos_kind_start_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX videos_kind_start_at_idx ON public.videos USING btree (kind, start_at);


--
-- Name: videos_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX videos_status_idx ON public.videos USING btree (status);


--
-- PostgreSQL database dump complete
--

