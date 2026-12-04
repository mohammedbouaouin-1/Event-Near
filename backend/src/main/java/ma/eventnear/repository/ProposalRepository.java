package ma.eventnear.repository;

import ma.eventnear.domain.entity.Proposal;
import ma.eventnear.domain.enums.ProposalStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ProposalRepository extends JpaRepository<Proposal, Long> {
    Optional<Proposal> findByQuoteRequestId(Long quoteRequestId);
    List<Proposal> findByQuoteRequestEventIdOrderByCreatedAtDesc(Long eventId);
    List<Proposal> findByQuoteRequestEventServiceIdAndStatus(Long eventServiceId, ProposalStatus status);
    List<Proposal> findByQuoteRequestEventServiceId(Long eventServiceId);
    List<Proposal> findByProfessionalIdOrderByCreatedAtDesc(Long professionalId);
    List<Proposal> findByStatusAndValidUntilBefore(ProposalStatus status, LocalDate date);
    Optional<Proposal> findByIdAndQuoteRequestOrganizerId(Long id, Long organizerId);
    Optional<Proposal> findByIdAndProfessionalId(Long id, Long professionalId);
    long countByProfessionalId(Long professionalId);
}
