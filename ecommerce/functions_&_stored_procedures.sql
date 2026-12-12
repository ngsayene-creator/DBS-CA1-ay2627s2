CREATE OR REPLACE FUNCTION public.create_comment(p_review_id integer, p_member_id integer, p_parent_comment_id integer, p_comment_text text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_review_author INTEGER;
    v_parent_author INTEGER;
    v_comment_id INTEGER;
BEGIN
    IF p_comment_text IS NULL OR TRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment cannot be empty.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    SELECT member_id
    INTO v_review_author
    FROM review
    WHERE review_id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = v_review_author THEN
            RAISE EXCEPTION 'You cannot comment on your own review.';
        END IF;
    ELSE
        SELECT member_id
        INTO v_parent_author
        FROM comment
        WHERE comment_id = p_parent_comment_id
          AND review_id = p_review_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Parent comment does not exist in this review.';
        END IF;

        IF p_member_id <> v_review_author THEN
            RAISE EXCEPTION 'Only the review author can reply to comments.';
        END IF;

        IF v_parent_author = v_review_author THEN
            RAISE EXCEPTION 'You can only reply to another member''s comment.';
        END IF;
    END IF;

    INSERT INTO comment (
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
$function$


CREATE OR REPLACE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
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
        SELECT 1 FROM member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Check product exists
    IF NOT EXISTS (
        SELECT 1 FROM product
        WHERE id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.';
    END IF;

    -- Check for a completed order containing the product
    IF NOT EXISTS (
        SELECT 1
        FROM sale_order so
        JOIN sale_order_item soi
            ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION
            'You can only review products from completed orders.';
    END IF;

    -- Insert review
    INSERT INTO review (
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
$function$


CREATE OR REPLACE FUNCTION public.delete_comment(p_comment_id integer, p_member_id integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
$function$


CREATE OR REPLACE FUNCTION public.delete_review(p_review_id integer, p_member_id integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
$function$


CREATE OR REPLACE FUNCTION public.get_comments(p_review_id integer)
 RETURNS TABLE(comment_id integer, member_id integer, username character varying, parent_comment_id integer, comment_text text, created_at timestamp without time zone, depth integer)
 LANGUAGE plpgsql
AS $function$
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
$function$


CREATE OR REPLACE FUNCTION public.get_product_reviews(p_product_id integer)
 RETURNS TABLE(review_id integer, member_id integer, username character varying, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
 LANGUAGE plpgsql
AS $function$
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
$function$


CREATE OR REPLACE FUNCTION public.get_reviews(p_member_id integer)
 RETURNS TABLE(review_id integer, product_id integer, product_name character varying, rating integer, review_text text, created_at timestamp without time zone, updated_at timestamp without time zone)
 LANGUAGE plpgsql
AS $function$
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
$function$


CREATE OR REPLACE FUNCTION public.get_sale_order_summary(p_status character varying DEFAULT NULL::character varying, p_member_id integer DEFAULT NULL::integer, p_start_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_end_date timestamp without time zone DEFAULT NULL::timestamp without time zone, p_sort_by character varying DEFAULT 'order_datetime'::character varying, p_sort_order character varying DEFAULT 'DESC'::character varying, p_product_type character varying DEFAULT NULL::character varying, p_gender character DEFAULT NULL::bpchar)
 RETURNS TABLE(order_id integer, member_id integer, username character varying, order_datetime timestamp without time zone, status character varying, total_items bigint, total_quantity numeric, total_amount numeric, gender character, product_names text, product_types text, average_unit_price numeric)
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF p_start_date IS NOT NULL
       AND p_end_date IS NOT NULL
       AND p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Start date cannot be later than end date.';
    END IF;

    IF LOWER(p_sort_by) NOT IN (
        'order_id',
        'username',
        'order_datetime',
        'status',
        'total_quantity',
        'total_amount'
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
            SUM(soi.quantity * p.unit_price)
            / NULLIF(SUM(soi.quantity), 0),
            0
        )
    FROM sale_order so
    JOIN member m
        ON so.member_id = m.id
     JOIN sale_order_item soi
        ON so.id = soi.sale_order_id
    LEFT JOIN product p
        ON soi.product_id = p.id
    WHERE
        (p_status IS NULL OR UPPER(so.status) = UPPER(p_status))
        AND (p_member_id IS NULL OR so.member_id = p_member_id)
        AND (p_start_date IS NULL OR so.order_datetime >= p_start_date)
        AND (p_end_date IS NULL OR so.order_datetime <= p_end_date)
        AND (p_product_type IS NULL OR p.product_type = p_product_type)
        AND (p_gender IS NULL OR m.gender = p_gender)
    GROUP BY
        so.id,
        so.member_id,
        m.username,
        so.order_datetime,
        so.status,
        m.gender
    ORDER BY
        CASE WHEN LOWER(p_sort_by) = 'order_id'
             AND UPPER(p_sort_order) = 'ASC' THEN so.id END ASC,
        CASE WHEN LOWER(p_sort_by) = 'order_id'
             AND UPPER(p_sort_order) = 'DESC' THEN so.id END DESC,

        CASE WHEN LOWER(p_sort_by) = 'username'
             AND UPPER(p_sort_order) = 'ASC' THEN m.username END ASC,
        CASE WHEN LOWER(p_sort_by) = 'username'
             AND UPPER(p_sort_order) = 'DESC' THEN m.username END DESC,

        CASE WHEN LOWER(p_sort_by) = 'order_datetime'
             AND UPPER(p_sort_order) = 'ASC' THEN so.order_datetime END ASC,
        CASE WHEN LOWER(p_sort_by) = 'order_datetime'
             AND UPPER(p_sort_order) = 'DESC' THEN so.order_datetime END DESC,

        CASE WHEN LOWER(p_sort_by) = 'status'
             AND UPPER(p_sort_order) = 'ASC' THEN so.status END ASC,
        CASE WHEN LOWER(p_sort_by) = 'status'
             AND UPPER(p_sort_order) = 'DESC' THEN so.status END DESC,

        CASE WHEN LOWER(p_sort_by) = 'total_quantity'
             AND UPPER(p_sort_order) = 'ASC'
             THEN COALESCE(SUM(soi.quantity), 0) END ASC,
        CASE WHEN LOWER(p_sort_by) = 'total_quantity'
             AND UPPER(p_sort_order) = 'DESC'
             THEN COALESCE(SUM(soi.quantity), 0) END DESC,

        CASE WHEN LOWER(p_sort_by) = 'total_amount'
             AND UPPER(p_sort_order) = 'ASC'
             THEN COALESCE(SUM(soi.quantity * p.unit_price), 0) END ASC,
        CASE WHEN LOWER(p_sort_by) = 'total_amount'
             AND UPPER(p_sort_order) = 'DESC'
             THEN COALESCE(SUM(soi.quantity * p.unit_price), 0) END DESC;
END;
$function$


CREATE OR REPLACE FUNCTION public.update_review(p_review_id integer, p_member_id integer, p_rating integer, p_review_text text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
$function$
