"""Poetry serializers preserving camelCase keys, stanza breaks, and copyright rules."""
from __future__ import annotations

from rest_framework import serializers

from apps.core.utils import (
    estimate_reading_time,
    extract_first_lines,
    slugify_editorial,
    truncate_string,
)
from apps.core.validators import SLUG_PATTERN

from .models import Category, Collection, Poem


class CategorySerializer(serializers.ModelSerializer):
    categoryId = serializers.CharField(source="category_id", max_length=128, required=False)
    isDemo = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ("categoryId", "name", "slug", "description", "image", "isDemo")

    def get_isDemo(self, obj: Category) -> bool:
        return False

    def validate(self, attrs):
        name = truncate_string(attrs.get("name", ""), 60)
        if not name:
            raise serializers.ValidationError({"name": "Category name is required."})
        slug = attrs.get("slug") or slugify_editorial(name, max_len=60)
        attrs["name"] = name
        attrs["slug"] = slug[:60]
        attrs["category_id"] = attrs.get("category_id") or f"cat_{attrs['slug']}"
        attrs["description"] = truncate_string(attrs.get("description", ""), 300)
        return attrs


class PoemSerializer(serializers.ModelSerializer):
    poemId = serializers.CharField(source="poem_id", max_length=128, required=False)
    authorId = serializers.CharField(source="author_id", max_length=128, required=False)
    authorPenName = serializers.CharField(source="author_pen_name", max_length=100, required=False)
    authorUsername = serializers.CharField(
        source="author_username", max_length=40, required=False, allow_blank=True, default=""
    )
    authorAvatar = serializers.CharField(
        source="author_avatar", max_length=1000, required=False, allow_blank=True, default=""
    )
    collectionId = serializers.CharField(
        source="collection_id", max_length=128, required=False, allow_blank=True, default=""
    )
    collectionTitle = serializers.CharField(
        source="collection_title", max_length=160, required=False, allow_blank=True, default=""
    )
    coverImage = serializers.CharField(
        source="cover_image", max_length=1000, required=False, allow_blank=True, default=""
    )
    commentsEnabled = serializers.BooleanField(source="comments_enabled", required=False, default=True)
    copyrightDeclaration = serializers.BooleanField(source="copyright_declaration", required=True)
    isFeatured = serializers.BooleanField(source="is_featured", read_only=True)
    isDailyVerse = serializers.BooleanField(source="is_daily_verse", read_only=True)
    isDemo = serializers.SerializerMethodField()
    publishedAt = serializers.DateTimeField(source="published_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)
    viewCount = serializers.IntegerField(source="view_count", read_only=True)
    likeCount = serializers.IntegerField(source="like_count", read_only=True)
    bookmarkCount = serializers.IntegerField(source="bookmark_count", read_only=True)
    shareCount = serializers.IntegerField(source="share_count", read_only=True)
    readingTimeMinutes = serializers.SerializerMethodField()

    class Meta:
        model = Poem
        fields = (
            "poemId",
            "authorId",
            "authorPenName",
            "authorUsername",
            "authorAvatar",
            "title",
            "subtitle",
            "content",
            "excerpt",
            "intro",
            "category",
            "tags",
            "language",
            "collectionId",
            "collectionTitle",
            "coverImage",
            "slug",
            "status",
            "commentsEnabled",
            "copyrightDeclaration",
            "isFeatured",
            "isDailyVerse",
            "isDemo",
            "publishedAt",
            "createdAt",
            "updatedAt",
            "viewCount",
            "likeCount",
            "bookmarkCount",
            "shareCount",
            "readingTimeMinutes",
        )

    def get_isDemo(self, obj: Poem) -> bool:
        return False

    def get_readingTimeMinutes(self, obj: Poem) -> int:
        return estimate_reading_time(obj.content)

    def validate_copyrightDeclaration(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError("Please confirm the copyright declaration before saving.")
        return value

    def validate_content(self, value: str) -> str:
        # Preserve exact stanza line breaks!
        preserved = value[:25000]
        if len(preserved.strip()) < 1:
            raise serializers.ValidationError("Please write your poem content before saving.")
        return preserved

    def validate(self, attrs):
        title = truncate_string(attrs.get("title", getattr(self.instance, "title", "")), 160)
        if not title:
            raise serializers.ValidationError({"title": "Please enter a poem title before saving."})
        attrs["title"] = title

        if "subtitle" in attrs:
            attrs["subtitle"] = truncate_string(attrs["subtitle"], 200)
        if "intro" in attrs:
            attrs["intro"] = truncate_string(attrs["intro"], 800)

        content = attrs.get("content", getattr(self.instance, "content", ""))
        raw_excerpt = attrs.get("excerpt", getattr(self.instance, "excerpt", ""))
        attrs["excerpt"] = (raw_excerpt.strip() or extract_first_lines(content))[:500]

        category = truncate_string(attrs.get("category", getattr(self.instance, "category", "Love")), 60) or "Love"
        attrs["category"] = category

        raw_lang = truncate_string(attrs.get("language", getattr(self.instance, "language", "English")), 40)
        attrs["language"] = raw_lang if len(raw_lang) >= 2 else "English"

        raw_slug = str(attrs.get("slug", getattr(self.instance, "slug", ""))).strip().lower()
        attrs["slug"] = (raw_slug if SLUG_PATTERN.match(raw_slug) else slugify_editorial(raw_slug or title))[:160]

        raw_tags = attrs.get("tags")
        if raw_tags is not None:
            cleaned_tags = [truncate_string(t, 40) for t in raw_tags if truncate_string(t, 40)][:10]
            attrs["tags"] = cleaned_tags or [category]
        elif self.instance is None:
            attrs["tags"] = [category]

        return attrs


class CollectionSerializer(serializers.ModelSerializer):
    collectionId = serializers.CharField(source="collection_id", max_length=128, required=False)
    authorId = serializers.CharField(source="author_id", max_length=128, required=False)
    authorPenName = serializers.CharField(source="author_pen_name", max_length=100, required=False)
    coverImage = serializers.CharField(
        source="cover_image", max_length=1000, required=False, allow_blank=True, default=""
    )
    poemIds = serializers.ListField(
        source="poem_ids",
        child=serializers.CharField(max_length=128),
        required=False,
        default=list,
    )
    publicationDate = serializers.CharField(
        source="publication_date", max_length=32, required=False, allow_blank=True, default=""
    )
    isDemo = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Collection
        fields = (
            "collectionId",
            "authorId",
            "authorPenName",
            "title",
            "subtitle",
            "description",
            "coverImage",
            "genre",
            "language",
            "poemIds",
            "publicationDate",
            "status",
            "isDemo",
            "createdAt",
            "updatedAt",
        )

    def get_isDemo(self, obj: Collection) -> bool:
        return False

    def validate_description(self, value: str) -> str:
        cleaned = truncate_string(value, 1500)
        if len(cleaned) < 5:
            raise serializers.ValidationError("Collection description must be at least 5 characters long.")
        return cleaned

    def validate_poemIds(self, value: list[str]) -> list[str]:
        return [str(pid).strip() for pid in value if str(pid).strip()][:100]
