from src.app import activities


def test_unregister_removes_only_selected_participant(client):
    # Arrange
    email = "first+club@example.com"
    activities["Chess Club"]["participants"] = [
        email,
        "other@example.com",
    ]

    # Act
    response = client.delete(
        "/activities/Chess%20Club/signup",
        params={"email": email},
    )

    # Assert
    assert response.status_code == 200
    assert activities["Chess Club"]["participants"] == ["other@example.com"]
    assert (
        client.get("/activities").json()["Chess Club"]["participants"]
        == ["other@example.com"]
    )


def test_unregister_missing_participant(client):
    # Arrange
    activities["Chess Club"]["participants"] = [
        "first+club@example.com",
        "other@example.com",
    ]

    # Act
    response = client.delete(
        "/activities/Chess%20Club/signup",
        params={"email": "missing@example.com"},
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Student is not signed up"
    assert len(activities["Chess Club"]["participants"]) == 2


def test_unregister_missing_activity(client):
    # Arrange
    activity_name = "Missing"

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup",
        params={"email": "first+club@example.com"},
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Activity not found"
