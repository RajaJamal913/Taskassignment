from rest_framework import serializers
from django.contrib.auth import get_user_model

from .models import Team, TeamMember, Invitation

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Minimal user representation returned inside TeamMember payloads."""
    class Meta:
        model = User
        fields = ("id", "username", "email")


class TeamMemberSerializer(serializers.ModelSerializer):
    # Keep writable primary-key behavior for create/update payloads:
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())
    team = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all())

    class Meta:
        model = TeamMember
        fields = ["id", "team", "user", "joined_at"]
        read_only_fields = ["joined_at"]

    def validate(self, attrs):
        team = attrs.get("team")
        user = attrs.get("user")
        if TeamMember.objects.filter(team=team, user=user).exists():
            raise serializers.ValidationError("This user is already a member of the team.")
        return attrs

    def to_representation(self, instance):
        """
        Return the default representation but replace the `user` id with
        the nested user object (id, username, email) so frontend can show names.
        """
        rep = super().to_representation(instance)
        # Replace 'user' id with nested object
        rep["user"] = UserSerializer(instance.user, context=self.context).data
        return rep


class TeamSerializer(serializers.ModelSerializer):
    # When serializing a Team, include the members (will use TeamMemberSerializer.to_representation)
    members = TeamMemberSerializer(many=True, read_only=True)

    class Meta:
        model = Team
        fields = ["id", "name", "created_by", "created_at", "members"]
        read_only_fields = ["created_by"]


class InviteEmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class InvitationSerializer(serializers.ModelSerializer):
    inviter = serializers.PrimaryKeyRelatedField(read_only=True)
    token = serializers.CharField(read_only=True)

    class Meta:
        model = Invitation
        fields = ["id", "team", "inviter", "email", "token", "sent", "created_at", "notes"]
        read_only_fields = ["inviter", "token", "sent", "created_at"]

    def validate(self, attrs):
        team = attrs.get("team")
        email = attrs.get("email")

        if not team or not email:
            return attrs

        existing_users = User.objects.filter(email__iexact=email)
        if existing_users.exists():
            if TeamMember.objects.filter(team=team, user__in=existing_users).exists():
                raise serializers.ValidationError("That email belongs to a user who is already a team member.")

        if Invitation.objects.filter(team=team, email__iexact=email).exists():
            raise serializers.ValidationError("An invitation for that email and team already exists.")

        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        if not request or not getattr(request, "user", None) or not request.user.is_authenticated:
            raise serializers.ValidationError("Inviter must be an authenticated user.")
        inviter = request.user
        invitation = Invitation.objects.create(inviter=inviter, **validated_data)
        return invitation