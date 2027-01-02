--
-- PostgreSQL database dump
--

\restrict CGF992HMYgS9znaml7tcZMfK9SadgaVLHTQFYrNMTcZZILZfYu0MgRvzDTTbfDX

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

-- Started on 2027-01-01 13:32:36

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 247 (class 1255 OID 25494)
-- Name: create_comment(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_comment(p_review_id integer, p_member_id integer, p_parent_comment_id integer, p_comment_text text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_comment_id INTEGER;
BEGIN
    -- Validate comment text
    IF p_comment_text IS NULL OR TRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment cannot be empty.';
    END IF;

    -- Check member exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Check review exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.review
        WHERE review_id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    -- Validate parent comment
    IF p_parent_comment_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM public.comment
            WHERE comment_id = p_parent_comment_id
              AND review_id = p_review_id
        ) THEN
            RAISE EXCEPTION 'Parent comment does not exist in this review.';
        END IF;
    END IF;

    -- Prevent review authors from commenting on their own reviews
    IF p_parent_comment_id IS NULL THEN
        IF EXISTS (
            SELECT 1
            FROM public.review
            WHERE review_id = p_review_id
              AND member_id = p_member_id
        ) THEN
            RAISE EXCEPTION 'You cannot comment on your own review.';
        END IF;

    -- Review authors may only reply to comments made by other members
    ELSE
        IF EXISTS (
            SELECT 1
            FROM public.review r
            JOIN public.comment c
                ON c.comment_id = p_parent_comment_id
            WHERE r.review_id = p_review_id
              AND r.member_id = p_member_id
              AND c.member_id = r.member_id
        ) THEN
            RAISE EXCEPTION
                'You can only reply to comments made by other members on your review.';
        END IF;
    END IF;

    -- Insert comment
    INSERT INTO public.comment (
        review_id,
        member_id,
        parent_comment_id,
        comment_text
    )
    VALUES (
        p_review_id,
        p_member_id,
        p_parent_comment_id,
        p_comment_text
    )
    RETURNING comment_id INTO v_comment_id;

    RETURN v_comment_id;
END;
$$;


--
-- TOC entry 252 (class 1255 OID 25490)
-- Name: create_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_review_id INTEGER;
BEGIN
    -- Validate rating
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- Validate review text
    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    -- Check member exists
    IF NOT EXISTS (
        SELECT 1 FROM public.member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Check product exists
    IF NOT EXISTS (
        SELECT 1 FROM public.product
        WHERE id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.';
    END IF;

    -- Check whether member purchased this product in a completed order
    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi
            ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION
            'You can only review products from completed orders.';
    END IF;

    -- Insert review
    INSERT INTO public.review (
        member_id,
        product_id,
        rating,
        review_text
    )
    VALUES (
        p_member_id,
        p_product_id,
        p_rating,
        p_review_text
    )
    RETURNING review_id INTO v_review_id;

    RETURN v_review_id;
END;
$$;


--
-- TOC entry 249 (class 1255 OID 25496)
-- Name: delete_comment(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_comment(p_comment_id integer, p_member_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM member WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM comment
        WHERE comment_id = p_comment_id
          AND member_id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Comment does not exist or you are not authorised to delete it.';
    END IF;

    DELETE FROM comment
    WHERE comment_id = p_comment_id
      AND member_id = p_member_id;
END;
$$;


--
-- TOC entry 246 (class 1255 OID 25493)
-- Name: delete_review(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_review(p_review_id integer, p_member_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check whether review exists and belongs to member
    IF NOT EXISTS (
        SELECT 1
        FROM review
        WHERE review_id = p_review_id
          AND member_id = p_member_id
    ) THEN
        RAISE EXCEPTION
            'Review does not exist or you are not authorised to delete it.';
    END IF;

    -- Delete review and its associated comments
    DELETE FROM review
    WHERE review_id = p_review_id
      AND member_id = p_member_id;

END;
$$;


--
-- TOC entry 248 (class 1255 OID 25495)
-- Name: get_comments(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_comments(p_review_id integer) RETURNS TABLE(comment_id integer, member_id integer, username character varying, parent_comment_id integer, comment_text text, created_at timestamp without time zone, depth integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM review WHERE review_id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    RETURN QUERY
    WITH RECURSIVE comment_tree AS (
        SELECT
            c.comment_id,
            c.member_id,
            c.parent_comment_id,
            c.comment_text,
            c.created_at,
            0 AS depth,
            ARRAY[c.comment_id] AS path
        FROM comment c
        WHERE c.review_id = p_review_id
          AND c.parent_comment_id IS NULL

        UNION ALL

        SELECT
            child.comment_id,
            child.member_id,
            child.parent_comment_id,
            child.comment_text,
            child.created_at,
            parent.depth + 1,
            parent.path || child.comment_id
        FROM comment child
        JOIN comment_tree parent
          ON child.parent_comment_id = parent.comment_id
        WHERE child.review_id = p_review_id
    )
    SELECT
        ct.comment_id,
        ct.member_id,
        m.username,
        ct.parent_comment_id,
        ct.comment_text,
        ct.created_at,
        ct.depth
    FROM comment_tree ct
    JOIN member m ON m.id = ct.member_id
    ORDER BY ct.path;
END;
$$;


--
-- TOC entry 250 (class 1255 OID 25498)
-- Name: get_product_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_product_reviews(p_product_id integer) RETURNS TABLE(review_id integer, member_id integer, username character varying, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM product WHERE id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.';
    END IF;

    RETURN QUERY
    SELECT
        r.review_id,
        r.member_id,
        m.username,
        r.rating,
        r.review_text,
        r.created_at,
        r.updated_at
    FROM review r
    JOIN member m ON m.id = r.member_id
    WHERE r.product_id = p_product_id
    ORDER BY r.created_at DESC;
END;
$$;


--
-- TOC entry 244 (class 1255 OID 25491)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(review_id integer, product_id integer, product_name character varying, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check whether member exists
    IF NOT EXISTS (
        SELECT 1
        FROM member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Retrieve all reviews belonging to the member
    RETURN QUERY
    SELECT
        r.review_id,
        r.product_id,
        p.name,
        r.rating,
        r.review_text,
        r.created_at,
        r.updated_at
    FROM review r
    JOIN product p
        ON r.product_id = p.id
    WHERE r.member_id = p_member_id
    ORDER BY r.created_at DESC;

END;
$$;


--
-- TOC entry 251 (class 1255 OID 25546)
-- Name: get_sale_order_dashboard_stats(character varying, integer, timestamp without time zone, timestamp without time zone, character varying, character, character varying); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_dashboard_stats(p_status character varying DEFAULT NULL::character varying, p_member_id integer DEFAULT NULL::integer, p_start_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_end_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_product_type character varying DEFAULT NULL::character varying, p_gender character DEFAULT NULL::bpchar, p_age_group character varying DEFAULT NULL::character varying) RETURNS TABLE(total_orders bigint, total_revenue numeric, total_customers bigint, average_order_value numeric)
    LANGUAGE sql STABLE
    AS $$
    SELECT
        COUNT(*)::BIGINT AS total_orders,

        COALESCE(
            SUM(s.total_amount)
                FILTER (WHERE UPPER(s.status) = 'COMPLETED'),
            0
        )::NUMERIC AS total_revenue,

        COUNT(DISTINCT s.member_id)::BIGINT AS total_customers,

        COALESCE(
            SUM(s.total_amount)
                FILTER (WHERE UPPER(s.status) = 'COMPLETED')
            /
            NULLIF(
                COUNT(*)
                    FILTER (WHERE UPPER(s.status) = 'COMPLETED'),
                0
            ),
            0
        )::NUMERIC AS average_order_value

    FROM public.get_sale_order_summary(
        p_status,
        p_member_id,
        p_start_date,
        p_end_date,
        'order_datetime',
        'DESC',
        p_product_type,
        p_gender,
        p_age_group
    ) AS s;
$$;


--
-- TOC entry 253 (class 1255 OID 25544)
-- Name: get_sale_order_summary(character varying, integer, timestamp without time zone, timestamp without time zone, character varying, character varying, character varying, character, character varying); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_summary(p_status character varying DEFAULT NULL::character varying, p_member_id integer DEFAULT NULL::integer, p_start_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_end_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_sort_by character varying DEFAULT 'order_datetime'::character varying, p_sort_order character varying DEFAULT 'DESC'::character varying, p_product_type character varying DEFAULT NULL::character varying, p_gender character DEFAULT NULL::bpchar, p_age_group character varying DEFAULT NULL::character varying) RETURNS TABLE(order_id integer, member_id integer, username character varying, order_datetime timestamp without time zone, status character varying, total_items bigint, total_quantity numeric, total_amount numeric, gender character, product_names text, product_types text, average_unit_price numeric)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_start_date IS NOT NULL
       AND p_end_date IS NOT NULL
       AND p_start_date >= p_end_date THEN
        RAISE EXCEPTION 'Start date must be earlier than end date.';
    END IF;

    IF p_age_group IS NOT NULL
       AND p_age_group NOT IN ('Young Adult', 'Adult', 'Mature Adult') THEN
        RAISE EXCEPTION 'Invalid age group.';
    END IF;

    IF LOWER(p_sort_by) NOT IN (
        'order_id', 'username', 'order_datetime', 'status',
        'total_quantity', 'total_amount', 'order_count'
    ) THEN
        RAISE EXCEPTION 'Invalid sorting column.';
    END IF;

    IF UPPER(p_sort_order) NOT IN ('ASC', 'DESC') THEN
        RAISE EXCEPTION 'Sort order must be ASC or DESC.';
    END IF;

    RETURN QUERY
    SELECT
        so.id,
        so.member_id,
        m.username,
        so.order_datetime,
        so.status,
        COUNT(soi.id)::BIGINT,
        COALESCE(SUM(soi.quantity), 0),
        COALESCE(SUM(soi.quantity * p.unit_price), 0),
        m.gender,
        COALESCE(STRING_AGG(DISTINCT p.name, ', ' ORDER BY p.name), ''),
        COALESCE(STRING_AGG(DISTINCT p.product_type, ', ' ORDER BY p.product_type), ''),
        COALESCE(
            SUM(soi.quantity * p.unit_price) / NULLIF(SUM(soi.quantity), 0),
            0
        )
    FROM sale_order so
    JOIN member m ON so.member_id = m.id
    JOIN sale_order_item soi ON so.id = soi.sale_order_id
    LEFT JOIN product p ON soi.product_id = p.id
    WHERE
        (p_status IS NULL OR UPPER(so.status) = UPPER(p_status))
        AND (p_member_id IS NULL OR so.member_id = p_member_id)
        AND (p_start_date IS NULL OR so.order_datetime >= p_start_date)
        AND (p_end_date IS NULL OR so.order_datetime < p_end_date)
        AND (p_product_type IS NULL OR p.product_type = p_product_type)
        AND (p_gender IS NULL OR m.gender = p_gender)
        AND (
            p_age_group IS NULL
            OR (p_age_group = 'Young Adult'
                AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 18 AND 29)
            OR (p_age_group = 'Adult'
                AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) BETWEEN 30 AND 39)
            OR (p_age_group = 'Mature Adult'
                AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob)) >= 40)
        )
    GROUP BY
        so.id, so.member_id, m.username, so.order_datetime, so.status, m.gender
    ORDER BY
        CASE WHEN LOWER(p_sort_by) = 'order_id' AND UPPER(p_sort_order) = 'ASC' THEN so.id END ASC,
        CASE WHEN LOWER(p_sort_by) = 'order_id' AND UPPER(p_sort_order) = 'DESC' THEN so.id END DESC,
        CASE WHEN LOWER(p_sort_by) = 'username' AND UPPER(p_sort_order) = 'ASC' THEN m.username END ASC,
        CASE WHEN LOWER(p_sort_by) = 'username' AND UPPER(p_sort_order) = 'DESC' THEN m.username END DESC,
        CASE WHEN LOWER(p_sort_by) = 'order_datetime' AND UPPER(p_sort_order) = 'ASC' THEN so.order_datetime END ASC,
        CASE WHEN LOWER(p_sort_by) = 'order_datetime' AND UPPER(p_sort_order) = 'DESC' THEN so.order_datetime END DESC,
        CASE WHEN LOWER(p_sort_by) = 'status' AND UPPER(p_sort_order) = 'ASC' THEN so.status END ASC,
        CASE WHEN LOWER(p_sort_by) = 'status' AND UPPER(p_sort_order) = 'DESC' THEN so.status END DESC,
        CASE WHEN LOWER(p_sort_by) = 'total_quantity' AND UPPER(p_sort_order) = 'ASC' THEN COALESCE(SUM(soi.quantity), 0) END ASC,
        CASE WHEN LOWER(p_sort_by) = 'total_quantity' AND UPPER(p_sort_order) = 'DESC' THEN COALESCE(SUM(soi.quantity), 0) END DESC,
        CASE WHEN LOWER(p_sort_by) = 'total_amount' AND UPPER(p_sort_order) = 'ASC' THEN COALESCE(SUM(soi.quantity * p.unit_price), 0) END ASC,
        CASE WHEN LOWER(p_sort_by) = 'total_amount' AND UPPER(p_sort_order) = 'DESC' THEN COALESCE(SUM(soi.quantity * p.unit_price), 0) END DESC,
        CASE WHEN LOWER(p_sort_by) = 'order_count' AND UPPER(p_sort_order) = 'ASC' THEN (
            SELECT COUNT(*) FROM sale_order so2 WHERE so2.member_id = so.member_id
        ) END ASC,
        CASE WHEN LOWER(p_sort_by) = 'order_count' AND UPPER(p_sort_order) = 'DESC' THEN (
            SELECT COUNT(*) FROM sale_order so2 WHERE so2.member_id = so.member_id
        ) END DESC,
        so.order_datetime DESC;
END;
$$;


--
-- TOC entry 245 (class 1255 OID 25492)
-- Name: update_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_review(p_review_id integer, p_member_id integer, p_rating integer, p_review_text text) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Validate rating
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- Validate review text
    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    -- Check whether review exists and belongs to member
    IF NOT EXISTS (
        SELECT 1
        FROM review
        WHERE review_id = p_review_id
          AND member_id = p_member_id
    ) THEN
        RAISE EXCEPTION
            'Review does not exist or you are not authorised to update it.';
    END IF;

    -- Update review
    UPDATE review
    SET
        rating = p_rating,
        review_text = p_review_text,
        updated_at = CURRENT_TIMESTAMP
    WHERE review_id = p_review_id
      AND member_id = p_member_id;

END;
$$;


--
-- TOC entry 232 (class 1259 OID 25462)
-- Name: comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment (
    comment_id integer NOT NULL,
    review_id integer NOT NULL,
    member_id integer NOT NULL,
    parent_comment_id integer,
    comment_text text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- TOC entry 231 (class 1259 OID 25461)
-- Name: comment_comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.comment_comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5088 (class 0 OID 0)
-- Dependencies: 231
-- Name: comment_comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comment_comment_id_seq OWNED BY public.comment.comment_id;


--
-- TOC entry 219 (class 1259 OID 25346)
-- Name: member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


--
-- TOC entry 220 (class 1259 OID 25356)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5089 (class 0 OID 0)
-- Dependencies: 220
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 221 (class 1259 OID 25357)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 222 (class 1259 OID 25361)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5090 (class 0 OID 0)
-- Dependencies: 222
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 223 (class 1259 OID 25362)
-- Name: product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


--
-- TOC entry 224 (class 1259 OID 25372)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5091 (class 0 OID 0)
-- Dependencies: 224
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 230 (class 1259 OID 25435)
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    review_id integer NOT NULL,
    member_id integer NOT NULL,
    product_id integer NOT NULL,
    rating integer NOT NULL,
    review_text text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- TOC entry 229 (class 1259 OID 25434)
-- Name: review_review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5092 (class 0 OID 0)
-- Dependencies: 229
-- Name: review_review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_review_id_seq OWNED BY public.review.review_id;


--
-- TOC entry 225 (class 1259 OID 25373)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 226 (class 1259 OID 25378)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5093 (class 0 OID 0)
-- Dependencies: 226
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 227 (class 1259 OID 25379)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 228 (class 1259 OID 25388)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5094 (class 0 OID 0)
-- Dependencies: 228
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4906 (class 2604 OID 25465)
-- Name: comment comment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment ALTER COLUMN comment_id SET DEFAULT nextval('public.comment_comment_id_seq'::regclass);


--
-- TOC entry 4896 (class 2604 OID 25389)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4897 (class 2604 OID 25390)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4898 (class 2604 OID 25391)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4903 (class 2604 OID 25438)
-- Name: review review_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN review_id SET DEFAULT nextval('public.review_review_id_seq'::regclass);


--
-- TOC entry 4901 (class 2604 OID 25392)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4902 (class 2604 OID 25393)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4926 (class 2606 OID 25474)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (comment_id);


--
-- TOC entry 4910 (class 2606 OID 25395)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4912 (class 2606 OID 25397)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4916 (class 2606 OID 25399)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4914 (class 2606 OID 25401)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4918 (class 2606 OID 25403)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4924 (class 2606 OID 25450)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (review_id);


--
-- TOC entry 4922 (class 2606 OID 25405)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4920 (class 2606 OID 25407)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4933 (class 2606 OID 25480)
-- Name: comment fk_comment_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4934 (class 2606 OID 25485)
-- Name: comment fk_comment_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_parent FOREIGN KEY (parent_comment_id) REFERENCES public.comment(comment_id) ON DELETE CASCADE;


--
-- TOC entry 4935 (class 2606 OID 25475)
-- Name: comment fk_comment_review; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT fk_comment_review FOREIGN KEY (review_id) REFERENCES public.review(review_id) ON DELETE CASCADE;


--
-- TOC entry 4927 (class 2606 OID 25408)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4931 (class 2606 OID 25451)
-- Name: review fk_review_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4932 (class 2606 OID 25456)
-- Name: review fk_review_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4929 (class 2606 OID 25413)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4930 (class 2606 OID 25418)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4928 (class 2606 OID 25423)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


-- Completed on 2027-01-01 13:32:36

--
-- PostgreSQL database dump complete
--

\unrestrict CGF992HMYgS9znaml7tcZMfK9SadgaVLHTQFYrNMTcZZILZfYu0MgRvzDTTbfDX

