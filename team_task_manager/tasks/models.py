from django.conf import settings
from django.db import models
from django.utils import timezone

User = settings.AUTH_USER_MODEL


class Task(models.Model):
    STATUS_TODO = "todo"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_DONE = "done"
    STATUS_CHOICES = [
        (STATUS_TODO, "To do"),
        (STATUS_IN_PROGRESS, "In progress"),
        (STATUS_DONE, "Done"),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    team = models.ForeignKey(
        "teams.Team", on_delete=models.CASCADE, related_name="tasks"
    )
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="created_tasks"
    )
    assignees = models.ManyToManyField(
        User, blank=True, related_name="assigned_tasks"
    )
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_TODO)
    priority = models.IntegerField(default=3)  # 1-high .. 5-low (optional)
    due_date = models.DateTimeField(blank=True, null=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["team"]),
            models.Index(fields=["status"]),
            models.Index(fields=["due_date"]),
        ]

    def mark_complete(self, when=None):
        when = when or timezone.now()
        self.status = self.STATUS_DONE
        self.completed_at = when
        self.save(update_fields=["status", "completed_at", "updated_at"])

    def __str__(self):
        return f"Task {self.id}: {self.title} (team={self.team_id})"