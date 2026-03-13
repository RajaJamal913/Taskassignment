from django.db import models
from django.contrib.auth.models import User

class Team(models.Model):
    name = models.CharField(max_length=255)
    created_by = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="created_teams"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} (id={self.id})"


class TeamMember(models.Model):
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="team_memberships")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["team", "user"], name="unique_team_user")
        ]

    def __str__(self):
        return f"{self.user.username} in {self.team.name}"
    
# teams/models.py (append)
from django.db import models
from django.contrib.auth.models import User

class Invitation(models.Model):
    """
    Stores invitation stubs for emails we tried to invite.
    No SMTP required — we store the invitation data so you can show it in UI/logs.
    """
    team = models.ForeignKey("teams.Team", on_delete=models.CASCADE)
    inviter = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sent_invitations")
    email = models.EmailField()
    token = models.CharField(max_length=64, blank=True, null=True)  # optional invite token
    created_at = models.DateTimeField(auto_now_add=True)
    sent = models.BooleanField(default=False)
    notes = models.TextField(blank=True)

    class Meta:
        unique_together = ("team", "email")

    def __str__(self):
        return f"Invite: {self.email} -> {self.team.name}"