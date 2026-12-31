from django.contrib import admin

from .models import Bookmark, Comment, CommentReply, Follow, Like, Notification, ReadingHistory


@admin.register(Bookmark)
class BookmarkAdmin(admin.ModelAdmin):
    list_display = ("bookmark_id", "reader_id", "poem_id", "created_at")
    search_fields = ("reader_id", "poem_id")


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
    list_display = ("like_id", "reader_id", "poem_id", "created_at")
    search_fields = ("reader_id", "poem_id")


@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    list_display = ("follow_id", "reader_id", "author_id", "created_at")
    search_fields = ("reader_id", "author_id")


@admin.register(ReadingHistory)
class ReadingHistoryAdmin(admin.ModelAdmin):
    list_display = ("history_id", "reader_id", "poem_id", "last_read_at")
    search_fields = ("reader_id", "poem_id")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("comment_id", "poem_id", "reader_name", "status", "is_deleted", "created_at")
    list_filter = ("status", "is_deleted")
    search_fields = ("poem_id", "reader_id", "reader_name", "content")


@admin.register(CommentReply)
class CommentReplyAdmin(admin.ModelAdmin):
    list_display = ("reply_id", "comment", "poem_id", "author_name", "is_poem_author", "is_deleted", "created_at")
    list_filter = ("is_poem_author", "is_deleted")
    search_fields = ("poem_id", "author_name", "content")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("notification_id", "recipient_id", "type", "is_read", "created_at")
    list_filter = ("type", "is_read")
    search_fields = ("recipient_id", "message", "related_id")
