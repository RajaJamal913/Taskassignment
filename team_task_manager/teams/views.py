# views.py
from django.contrib.auth import get_user_model
from django.db import transaction, IntegrityError

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Invitation, Team, TeamMember
from .serializers import (
    InviteEmailSerializer,
    InvitationSerializer,
    TeamMemberSerializer,
    TeamSerializer,
)

User = get_user_model()


from django.db import transaction, IntegrityError
from django.db.models import Q, Prefetch

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Invitation, Team, TeamMember
from .serializers import (
    InviteEmailSerializer,
    InvitationSerializer,
    TeamMemberSerializer,
    TeamSerializer,
)


class TeamViewSet(viewsets.ModelViewSet):
    """
    Teams visible to the user are:
      - teams the user created, OR
      - teams where the user is a member

    Permissions:
      - Only authenticated users can access these endpoints.
      - Only the team creator can delete the team or send invites (keeps original behaviour).
    """
    serializer_class = TeamSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        # Return teams either created by the user or where the user is a member.
        # Use distinct() to avoid duplicates when a user is both creator and member.
        qs = Team.objects.filter(Q(created_by=user) | Q(members__user=user)).distinct().order_by("-id")

        # Prefetch members and their related user objects to avoid N+1 queries when serializing members.
        qs = qs.prefetch_related(
            Prefetch("members", queryset=TeamMember.objects.select_related("user"))
        )

        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)
        
    import logging
    logger = logging.getLogger(__name__)

    def destroy(self, request, *args, **kwargs):
        team = self.get_object()
        
       

        if team.created_by != request.user:
            return Response(
                {"error": "Only team creator can delete the team"},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().destroy(request, *args, **kwargs)

    @action(
        detail=True,
        methods=["post"],
        url_path="invite",
        serializer_class=InviteEmailSerializer,  # renders an email field in browsable API
    )
    def invite(self, request, pk=None):
        """
        Invite a user to the team via email.

        POST /teams/{id}/invite/

        Body:
        {
            "email": "user@example.com"
        }

        Behaviour:
        - If user with this email exists -> add to team
        - If user doesn't exist -> create Invitation record (stub)
        """
        team = self.get_object()

        # Only creator can invite
        if team.created_by != request.user:
            return Response(
                {"error": "Only team creator can invite members"},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Validate the small email-only serializer (gives nice browsable UI + validation)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        if not email:
            return Response({"error": "email is required"}, status=status.HTTP_400_BAD_REQUEST)

        # Prevent inviting yourself (guard against request.user.email being None)
        user_email = (request.user.email or "").strip().lower()
        if user_email and email == user_email:
            return Response(
                {"error": "You are already the team owner"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # If an existing user account matches the email -> add to team
        user = User.objects.filter(email__iexact=email).first()
        if user:
            try:
                with transaction.atomic():
                    member, created = TeamMember.objects.get_or_create(team=team, user=user)
            except IntegrityError:
                # rare race condition — treat as already member
                return Response({"message": "User already a member"}, status=status.HTTP_200_OK)

            if created:
                return Response(
                    {"message": "User added to team", "team_member_id": member.id},
                    status=status.HTTP_201_CREATED,
                )

            return Response({"message": "User already a member"}, status=status.HTTP_200_OK)

        # No user exists -> create invitation (use InvitationSerializer so model.save() runs)
        # Case-insensitive duplicate check
        if Invitation.objects.filter(team=team, email__iexact=email).exists():
            return Response({"error": "Invitation already sent"}, status=status.HTTP_400_BAD_REQUEST)

        invitation_payload = {"team": team.id, "email": email}
        invitation_serializer = InvitationSerializer(data=invitation_payload, context={"request": request})
        invitation_serializer.is_valid(raise_exception=True)

        # create the Invitation (InvitationSerializer.create will set inviter from request.user)
        invitation = invitation_serializer.save()  # model.save() will run and generate token if implemented

        out = InvitationSerializer(invitation, context={"request": request}).data
        return Response(
            {"message": "Invitation created (stubbed)", "invitation": out},
            status=status.HTTP_201_CREATED,
        )
    
class TeamMemberViewSet(viewsets.ModelViewSet):
    serializer_class = TeamMemberSerializer
    permission_classes = [IsAuthenticated]

    # Restrict allowed methods
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        # Only show members of teams owned by logged-in user
        return TeamMember.objects.select_related("team", "user").filter(
            team__created_by=self.request.user
        )

    def create(self, request, *args, **kwargs):
        """
        Expected payload:

        {
            "team": <team_id>,
            "user": <user_id>
        }
        """
        team_id = request.data.get("team")
        user_id = request.data.get("user")

        if not team_id:
            return Response({"team": "This field is required."}, status=status.HTTP_400_BAD_REQUEST)

        if not user_id:
            return Response({"user": "This field is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            team = Team.objects.get(pk=team_id)
        except Team.DoesNotExist:
            raise NotFound("Invalid team id.")

        # Only team creator can add members
        if team.created_by != request.user:
            raise PermissionDenied("You cannot add members to a team you did not create.")

        try:
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return Response({"user": "Invalid user id."}, status=status.HTTP_400_BAD_REQUEST)

        # Create membership inside a transaction to avoid races
        try:
            with transaction.atomic():
                member, created = TeamMember.objects.get_or_create(team=team, user=user)
        except IntegrityError:
            # race; treat as already exists
            return Response({"detail": "User already exists in this team."}, status=status.HTTP_400_BAD_REQUEST)

        if not created:
            return Response({"detail": "User already exists in this team."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(member)
        return Response(serializer.data, status=status.HTTP_201_CREATED)