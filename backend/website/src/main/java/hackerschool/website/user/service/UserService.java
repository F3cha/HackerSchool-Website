package hackerschool.website.user.service;

import hackerschool.website.shared.exception.BadRequestException;
import hackerschool.website.shared.exception.ConflictException;
import hackerschool.website.shared.exception.NotFoundException;
import hackerschool.website.shared.storage.StorageService;
import hackerschool.website.user.domain.*;
import hackerschool.website.user.dto.*;
import hackerschool.website.user.event.MemberCreatedEvent;
import hackerschool.website.user.event.UserDeletedEvent;
import hackerschool.website.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.hibernate.Hibernate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {
    private static final String PHOTO_FOLDER = "members";
    private final UserRepository userRepository;
    private final StorageService storageService;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public UserResponse createClient(CreateClientRequest request) {
        validatePhoneNumber(request.phoneNumber());
        validateEmail(request.email());
        String email = normalizeEmail(request.email());
        ensureEmailFree(email);
        Client client = userRepository.save(new Client(request.name(), email, request.phoneNumber()));
        return toResponse(client);
    }

    // Creates a Member, ExternalMember or Admin; they share the same fields
    @Transactional
    public UserResponse createMember(CreateMemberRequest request, Role role) {
        validatePhoneNumber(request.phoneNumber());
        validateIstId(request.istId());
        String email = normalizeEmail(request.email());
        ensureEmailFree(email);
        if (request.istId() != null && userRepository.existsMemberByIstId(request.istId())) {
            throw new ConflictException("IST id is already in use");
        }
        Member member = switch (role) {
            case MEMBER ->
                    new Member(request.name(), email, request.phoneNumber(), request.istId(), request.bio(), null);
            case EXTERNALMEMBER ->
                    new ExternalMember(request.name(), email, request.phoneNumber(), request.istId(), request.bio(), null);
            case ADMIN -> new Admin(request.name(), email, request.phoneNumber(), request.istId(), request.bio(), null);
            case CLIENT -> throw new BadRequestException("Use createClient for clients");
        };
        userRepository.save(member);
        // Auth sends the "set your password" email once this commits
        eventPublisher.publishEvent(new MemberCreatedEvent(member.getId(), member.getEmail(), member.getName()));
        return toResponse(member);
    }

    @Transactional(readOnly = true)
    public UserResponse getUser(Long id) {
        return toResponse(findUser(id));
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsers() {
        return userRepository.findAllByOrderByNameAsc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listUsersByRole(Role role) {
        return userRepository.findAllByType(typeOf(role)).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicMemberResponse> listPublicMembers() {
        return userRepository.findAllMembers().stream()
                .map(m -> PublicMemberResponse.from(m, storageService.urlFor(m.getPhotoPath())))
                .toList();
    }

    // For other modules that only store user ids; unknown ids are left out
    @Transactional(readOnly = true)
    public Map<Long, UserResponse> getUsersByIds(Collection<Long> ids) {
        return userRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(User::getId, this::toResponse));
    }

    @Transactional
    public UserResponse updateUser(Long id, UpdateUserRequest request) {
        validatePhoneNumber(request.phoneNumber());
        User user = findUser(id);
        String email = normalizeEmail(request.email());
        if (!email.equals(user.getEmail())) {
            ensureEmailFree(email);
        }
        user.updateContactInfo(request.name(), email, request.phoneNumber());
        return toResponse(user);
    }

    // The user's own changes (Profile page): name, phone, and the bio for members
    @Transactional
    public UserResponse updateMyProfile(Long id, UpdateMyProfileRequest request) {
        validatePhoneNumber(request.phoneNumber());
        User user = findUser(id);
        user.updateContactInfo(request.name().trim(), user.getEmail(), blankToNull(request.phoneNumber()));
        if (user instanceof Member member) {
            member.updateBio(blankToNull(request.bio()));
        }
        return toResponse(user);
    }

    @Transactional
    public UserResponse updateMemberProfile(Long id, UpdateMemberProfileRequest request) {
        Member member = findMember(id);
        member.updateBio(request.bio());
        member.updateJobTitle(request.jobTitle());
        return toResponse(member);
    }

    // Stores the new photo first and only deletes the old one once the swap is done
    @Transactional
    public UserResponse updateMemberPhoto(Long id, MultipartFile photo) {
        Member member = findMember(id);
        String oldPhoto = member.getPhotoPath();
        member.updatePhotoPath(storageService.store(photo, PHOTO_FOLDER));
        storageService.delete(oldPhoto);
        return toResponse(member);
    }

    @Transactional
    public UserResponse removeMemberPhoto(Long id) {
        Member member = findMember(id);
        storageService.delete(member.getPhotoPath());
        member.updatePhotoPath(null);
        return toResponse(member);
    }

    // The last admin can't go: nobody could run the site anymore
    @Transactional
    public void deleteUser(Long id) {
        User user = findUser(id);
        if (user instanceof Admin && userRepository.findAllByType(Admin.class).size() <= 1) {
            throw new ConflictException("The last admin can't be deleted");
        }
        // Listeners run in this transaction, so a failure there keeps the user
        eventPublisher.publishEvent(new UserDeletedEvent(user.getId()));
        if (user instanceof Member member) {
            storageService.delete(member.getPhotoPath());
        }
        userRepository.delete(user);
    }

    // Unproxied: if a lazy reference (e.g. from a login row) was loaded first, findById returns that proxy,
    // and "instanceof Member/Admin" would be false for it
    private User findUser(Long id) {
        return userRepository.findById(id)
                .map(user -> (User) Hibernate.unproxy(user))
                .orElseThrow(() -> new NotFoundException("User", id));
    }

    private Member findMember(Long id) {
        if (findUser(id) instanceof Member member) {
            return member;
        }
        throw new BadRequestException("User " + id + " is not a member");
    }

    private void ensureEmailFree(String email) {
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Email is already in use");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private Class<? extends User> typeOf(Role role) {
        return switch (role) {
            case MEMBER -> Member.class;
            case EXTERNALMEMBER -> ExternalMember.class;
            case ADMIN -> Admin.class;
            case CLIENT -> Client.class;
        };
    }

    private UserResponse toResponse(User user) {
        String photoUrl = user instanceof Member member ? storageService.urlFor(member.getPhotoPath()) : null;
        return UserResponse.from(user, photoUrl);
    }

    // ist10 up to ist9999999
    private void validateIstId(String istId) {
        if (istId != null && !istId.matches("ist[1-9]\\d{1,6}")) {
            throw new BadRequestException("IST id must be \"ist\" followed by 2 to 7 digits, e.g. ist1100000");
        }
    }

    private void validatePhoneNumber(String phoneNumber) {
        if (phoneNumber != null && !phoneNumber.matches("\\+?\\d{9,15}")) {
            throw new BadRequestException("Phone number must be between 9 and 15 digits, optionally starting with +");
        }
    }

    private void validateEmail(String email) {
        if (email == null || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            throw new BadRequestException("Invalid email format");
        }

    }
}
