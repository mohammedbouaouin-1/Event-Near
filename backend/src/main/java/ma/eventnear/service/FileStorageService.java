package ma.eventnear.service;

import ma.eventnear.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE = 5L * 1024 * 1024;
    private static final Map<String, String> ALLOWED_TYPES = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private final Path uploadRoot;

    public FileStorageService(@Value("${app.upload.dir:uploads}") String uploadDir) {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    public StoredFile storeServiceImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Le fichier image est vide");
        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "L'image dépasse la taille maximale autorisée (5 Mo)");
        }

        String contentType = file.getContentType();
        String extension = contentType != null ? ALLOWED_TYPES.get(contentType.toLowerCase()) : null;
        if (extension == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Format non supporté. Formats acceptés : JPEG, PNG, WEBP");
        }

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Impossible de lire le fichier image");
        }

        if (!matchesMagicBytes(content, extension)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Le contenu du fichier ne correspond pas à une image JPEG, PNG ou WEBP valide");
        }

        String fileName = UUID.randomUUID() + extension;
        Path targetDir = uploadRoot.resolve("services");
        Path targetFile = targetDir.resolve(fileName).normalize();

        try {
            Files.createDirectories(targetDir);
            Files.write(targetFile, content);
            return new StoredFile("/uploads/services/" + fileName, "services/" + fileName);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Impossible d'enregistrer l'image");
        }
    }

    private boolean matchesMagicBytes(byte[] bytes, String extension) {
        if (bytes == null || bytes.length < 12) {
            return false;
        }
        return switch (extension) {
            case ".jpg" -> (bytes[0] & 0xFF) == 0xFF
                    && (bytes[1] & 0xFF) == 0xD8
                    && (bytes[2] & 0xFF) == 0xFF;
            case ".png" -> (bytes[0] & 0xFF) == 0x89
                    && bytes[1] == 0x50
                    && bytes[2] == 0x4E
                    && bytes[3] == 0x47
                    && bytes[4] == 0x0D
                    && bytes[5] == 0x0A
                    && bytes[6] == 0x1A
                    && bytes[7] == 0x0A;
            case ".webp" -> bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
    }

    public void deleteIfExists(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        Path target = uploadRoot.resolve(storageKey).normalize();
        if (target.startsWith(uploadRoot)) {
            try {
                Files.deleteIfExists(target);
            } catch (IOException ignored) {
            }
        }
    }

    public record StoredFile(String publicUrl, String storageKey) {}
}
