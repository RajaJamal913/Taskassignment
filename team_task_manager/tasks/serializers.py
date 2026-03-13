from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Task
from teams.models import Team
from teams.serializers import UserSerializer

User = get_user_model()


class TaskSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)

    assignees = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=User.objects.all(),
        required=False
    )

    team = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all())
    team_name = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Task
        fields = [
            "id",
            "title",
            "description",
            "team",
            "team_name",
            "created_by",
            "assignees",
            "status",
            "priority",
            "due_date",
            "completed_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "created_by",
            "completed_at",
            "created_at",
            "updated_at",
            "team_name",
        ]

    def get_team_name(self, obj):
        return obj.team.name if obj.team else None

    def validate(self, attrs):
        team = attrs.get("team") or getattr(self.instance, "team", None)
        assignees = attrs.get("assignees", None)

        if not team:
            raise serializers.ValidationError({"team": "Team is required."})

        if assignees:
            member_user_ids = set(
                team.members.all().values_list("user_id", flat=True)
            )

            bad = [u.id for u in assignees if u.id not in member_user_ids]

            if bad:
                raise serializers.ValidationError(
                    {"assignees": f"These users are not members of team {team.name}: {bad}"}
                )

        return attrs

    def to_representation(self, instance):
        rep = super().to_representation(instance)

        rep["assignees"] = UserSerializer(
            instance.assignees.all(),
            many=True,
            context=self.context
        ).data

        rep["created_by"] = (
            UserSerializer(instance.created_by, context=self.context).data
            if instance.created_by else None
        )

        return rep

    def create(self, validated_data):
        assignees = validated_data.pop("assignees", [])
        request = self.context.get("request")

        validated_data["created_by"] = getattr(request, "user", None)

        task = Task.objects.create(**validated_data)

        if assignees:
            task.assignees.set(assignees)

        return task

    def update(self, instance, validated_data):
        assignees = validated_data.pop("assignees", None)

        for attr, val in validated_data.items():
            setattr(instance, attr, val)

        instance.save()

        if assignees is not None:
            instance.assignees.set(assignees)

        return instance