package hackerschool.website.activity.domain;


import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;


@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Participation{

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "activity_id", nullable = false, updatable = false)
    private Activity activity;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Any logged-in user: client, member, external member or admin. The user lives in the user module, so only the id is stored.
    @Column(nullable = false, updatable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ParticipationStatus status;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    private LocalDateTime confirmedAt; // null until the participation is confirmed


    // paysFee is false for members, who always get in for free: they are confirmed right away even on paid activities
    public Participation(Activity activity, Long userId, boolean paysFee){
        this.activity = activity;
        this.userId = userId;
        if (activity.isFree() || !paysFee){
            this.status = ParticipationStatus.CONFIRMED;
            this.confirmedAt = LocalDateTime.now();
        } else {
            this.status = ParticipationStatus.PENDING_PAYMENT;
        }
    }

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public void cancelParticipation() { // Not sure if we should include this
        this.status = ParticipationStatus.CANCELLED;
    }

    public void confirm() {
        if (status != ParticipationStatus.PENDING_PAYMENT) {
            throw new IllegalStateException("Only pending participations can be confirmed");
        }
        status = ParticipationStatus.CONFIRMED;
        confirmedAt = LocalDateTime.now();
    }

    public boolean takesSeat() {
        return status == ParticipationStatus.CONFIRMED;
    }






}