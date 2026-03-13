from datetime import timedelta

from django.contrib.auth import authenticate, login, logout
from django.utils import timezone

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated, AllowAny

from tasks.models import Task
from tasks.serializers import TaskSerializer

from .serializers import RegisterSerializer


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response({"message": "User registered"}, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]
    REMINDER_DAYS = 1  # days ahead to include in reminders

    def post(self, request):
        username = request.data.get("username")
        password = request.data.get("password")

        if not username or not password:
            return Response({"error": "username and password required"},
                            status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(username=username, password=password)
        if not user:
            return Response({"error": "Invalid credentials"},
                            status=status.HTTP_401_UNAUTHORIZED)

        login(request, user)

        # Use date-based comparison so DateField and DateTimeField both work
        now = timezone.now()
        start_date = now.date()
        end_date = (now + timedelta(days=self.REMINDER_DAYS)).date()

        reminders_qs = (
            Task.objects.filter(assignees=user)
            .exclude(status=Task.STATUS_DONE)
            .filter(
                due_date__isnull=False,
                due_date__date__gte=start_date,
                due_date__date__lte=end_date,
            )
            .distinct()
            .order_by("due_date")
        )

        # optional: log counts for debugging
        # import logging
        # logging.getLogger(__name__).info("login reminders for %s: %d", user.username, reminders_qs.count())

        reminders = TaskSerializer(reminders_qs, many=True, context={"request": request}).data

        return Response({"message": "Logged in", "reminders": reminders}, status=status.HTTP_200_OK)
class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response({"message": "Logged out"}, status=status.HTTP_200_OK)

class ProfileView(APIView):
    permission_classes = [IsAuthenticated]
    REMINDER_DAYS = 1

    def get(self, request):
        user = request.user
        now = timezone.now()
        start_date = now.date()
        end_date = (now + timedelta(days=self.REMINDER_DAYS)).date()

        reminders_qs = (
            Task.objects.filter(assignees=user)
            .exclude(status=Task.STATUS_DONE)
            .filter(
                due_date__isnull=False,
                due_date__date__gte=start_date,
                due_date__date__lte=end_date,
            )
            .distinct()
            .order_by("due_date")
        )
        reminders = TaskSerializer(reminders_qs, many=True, context={"request": request}).data

        return Response({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "reminders": reminders,
        }, status=status.HTTP_200_OK)