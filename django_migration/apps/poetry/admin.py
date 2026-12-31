from django.contrib import admin

from .models import Category, Collection, CollectionPoem, Poem, PoemRevision


class CollectionPoemInline(admin.TabularInline):
    model = CollectionPoem
    extra = 0
    ordering = ("position",)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("category_id", "name", "slug")
    search_fields = ("name", "slug")


@admin.register(Poem)
class PoemAdmin(admin.ModelAdmin):
    list_display = (
        "poem_id",
        "title",
        "author_pen_name",
        "category",
        "status",
        "is_featured",
        "is_daily_verse",
        "view_count",
        "like_count",
        "bookmark_count",
        "share_count",
    )
    list_filter = ("status", "review_status", "is_deleted", "category", "language", "is_featured", "is_daily_verse")
    search_fields = ("poem_id", "title", "slug", "author_pen_name", "content")


@admin.register(PoemRevision)
class PoemRevisionAdmin(admin.ModelAdmin):
    list_display = ("revision_id", "poem_id_raw", "version_number", "title", "edited_by_id", "created_at")
    search_fields = ("poem_id_raw", "title", "change_summary")


@admin.register(Collection)
class CollectionAdmin(admin.ModelAdmin):
    list_display = ("collection_id", "title", "author_pen_name", "genre", "status", "publication_date")
    list_filter = ("status", "genre", "language")
    search_fields = ("collection_id", "title", "author_pen_name")
    inlines = [CollectionPoemInline]
