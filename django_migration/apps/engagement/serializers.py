from __future__ import annotations

from rest_framework import serializers

from .models import Comment, Notification, ReadingHistory


class ReadingHistorySerializer(serializers.ModelSerializer):
    historyId = serializers.CharField(source="history_id", read_only=True)
    readerId = serializers.CharField(source="reader_id", read_only=True)
    poemId = serializers.CharField(source="poem_id", read_only=True)
    lastReadAt = serializers.DateTimeField(source="last_read_at", read_only=True)

    class Meta:
        model = ReadingHistory
        fields = ("historyId", "readerId", "poemId", "lastReadAt")


class CommentSerializer(serializers.ModelSerializer):
    commentId = serializers.CharField(source="comment_id", read_only=True)
    poemId = serializers.CharField(source="poem_id", read_only=True)
    readerId = serializers.CharField(source="reader_id", read_only=True)
    readerName = serializers.CharField(source="reader_name", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Comment
        fields = ("commentId", "poemId", "readerId", "readerName", "content", "status", "createdAt")
        read_only_fields = ("commentId", "poemId", "readerId", "readerName", "status", "createdAt")


class NotificationSerializer(serializers.ModelSerializer):
    notificationId = serializers.CharField(source="notification_id", read_only=True)
    recipientId = serializers.CharField(source="recipient_id", read_only=True)
    relatedId = serializers.CharField(source="related_id", read_only=True)
    isRead = serializers.BooleanField(source="is_read")
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Notification
        fields = ("notificationId", "recipientId", "type", "message", "relatedId", "isRead", "createdAt")
        read_only_fields = ("notificationId", "recipientId", "type", "message", "relatedId", "createdAt")
