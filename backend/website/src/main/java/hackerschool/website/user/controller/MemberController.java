package hackerschool.website.user.controller;

import hackerschool.website.user.dto.PublicMemberResponse;
import hackerschool.website.user.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// Public members page
@RestController
@RequestMapping("/api/members")
@RequiredArgsConstructor
public class MemberController {

    private final UserService userService;

    // Every kind of member, alphabetically; clients are not listed
    @GetMapping
    public List<PublicMemberResponse> listMembers() {
        return userService.listPublicMembers();
    }
}
