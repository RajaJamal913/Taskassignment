from django.db import transaction, IntegrityError
from django.db.models import Q, Prefetch
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, NotFound

from .models import Task
from .serializers import TaskSerializer
from teams.models import TeamMember, Team

User = __import__("django.contrib.auth").contrib.auth.get_user_model()


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "put", "patch", "delete"]

    def get_serializer(self, *args, **kwargs):
        # Inject team queryset so serializer can validate properly.
        # When many=True, DRF returns a ListSerializer which wraps the actual child serializer.
        ser = super().get_serializer(*args, **kwargs)
        if hasattr(ser, 'fields') and 'team' in ser.fields:
            ser.fields['team'].queryset = Team.objects.all()
        elif hasattr(ser, 'child') and hasattr(ser.child, 'fields') and 'team' in ser.child.fields:
            ser.child.fields['team'].queryset = Team.objects.all()
        return ser

    def get_queryset(self):
        user = self.request.user
        qs = Task.objects.select_related("team", "created_by").prefetch_related("assignees", "team__members")
        # users can see tasks:
        # - for teams they created
        # - for teams where they are a member
        # - OR tasks assigned to them
        qs = qs.filter(
            Q(team__created_by=user) | Q(team__members__user=user) | Q(assignees=user)
        ).distinct()

        # Filtering by query params
        team_id = self.request.query_params.get("team")
        assigned = self.request.query_params.get("assigned")  # user id
        status = self.request.query_params.get("status")
        due_before = self.request.query_params.get("due_before")
        due_after = self.request.query_params.get("due_after")

        if team_id:
            qs = qs.filter(team_id=team_id)

        if assigned:
            qs = qs.filter(assignees__id=assigned)

        if status:
            qs = qs.filter(status=status)

        if due_before:
            qs = qs.filter(due_date__lte=due_before)

        if due_after:
            qs = qs.filter(due_date__gte=due_after)

        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        team = serializer.validated_data.get("team")
        user = self.request.user

        # Only allow creating a task if user is team member or team creator
        is_member = TeamMember.objects.filter(team=team, user=user).exists()
        if not (team.created_by == user or is_member):
            raise PermissionDenied("You must be a member of the team to create tasks for it.")

        serializer.save(created_by=user)

    def perform_update(self, serializer):
        # Allow updates only if user is a member or team creator
        task = self.get_object()
        user = self.request.user
        is_member = TeamMember.objects.filter(team=task.team, user=user).exists()
        if not (task.team.created_by == user or is_member):
            raise PermissionDenied("You must be a team member to update this task.")
        serializer.save()

    def destroy(self, request, *args, **kwargs):
        task = self.get_object()
        user = request.user
        # Only task creator or team creator may delete
        if not (task.created_by == user or task.team.created_by == user):
            raise PermissionDenied("Only the task creator or team owner can delete this task.")
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["post"], url_path="assign")
    def assign(self, request, pk=None):
        """
        POST /tasks/{id}/assign/  body: {"user_id": 5}
        assigns a single user (must be a team member)
        """
        task = self.get_object()
        user_to_add_id = request.data.get("user_id")
        if not user_to_add_id:
            return Response({"user_id": "This is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user_to_add = User.objects.get(pk=user_to_add_id)
        except User.DoesNotExist:
            raise NotFound("User not found.")

        # ensure membership
        if not TeamMember.objects.filter(team=task.team, user=user_to_add).exists():
            return Response({"error": "User is not a member of the task's team."}, status=status.HTTP_400_BAD_REQUEST)

        task.assignees.add(user_to_add)
        return Response({"message": "User assigned."}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="unassign")
    def unassign(self, request, pk=None):
        task = self.get_object()
        user_to_remove_id = request.data.get("user_id")
        if not user_to_remove_id:
            return Response({"user_id": "This is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user_to_remove = User.objects.get(pk=user_to_remove_id)
        except User.DoesNotExist:
            raise NotFound("User not found.")
        task.assignees.remove(user_to_remove)
        return Response({"message": "User unassigned."}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        task = self.get_object()
        # only allow marking complete if user is member or assignee
        user = request.user
        is_member = TeamMember.objects.filter(team=task.team, user=user).exists()
        is_assignee = task.assignees.filter(pk=user.pk).exists()
        if not (is_member or is_assignee or task.team.created_by == user):
            raise PermissionDenied("You cannot complete this task.")
        task.mark_complete()
        return Response({"message": "Task marked complete."}, status=status.HTTP_200_OK)