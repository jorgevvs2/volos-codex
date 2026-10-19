using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VolosCodex.Application.Requests;
using VolosCodex.Application.Services;
using VolosCodex.Domain.Entities;

namespace VolosCodex.Api.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CampaignController : ControllerBase
    {
        private readonly CampaignService _campaignService;
        private readonly IWebHostEnvironment _environment;

        public CampaignController(CampaignService campaignService, IWebHostEnvironment environment)
        {
            _campaignService = campaignService;
            _environment = environment;
        }

        [HttpPost]
        [Authorize]
        public async Task<IActionResult> CreateCampaign([FromBody] CreateCampaignRequest request)
        {
            try
            {
                var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var email = User.FindFirst(ClaimTypes.Email)?.Value;

                // Use provided GameMasterId or fallback to current user
                var gameMasterId = !string.IsNullOrEmpty(request.GameMasterId)
                    ? request.GameMasterId
                    : (email ?? userId ?? "unknown");

                var campaign = await _campaignService.CreateCampaignAsync(request.GuildId, request.Name, request.System, gameMasterId);
                return Ok(campaign);
            }
            catch (Exception ex)
            {
                return BadRequest(new { Error = ex.Message });
            }
        }

        [HttpGet("{guildId}")]
        public async Task<IActionResult> GetCampaigns(string guildId)
        {
            var campaigns = await _campaignService.GetCampaignsAsync(guildId);
            return Ok(campaigns);
        }

        [HttpGet("all")]
        public async Task<IActionResult> GetAllCampaigns()
        {
            var campaigns = await _campaignService.GetAllCampaignsAsync();
            return Ok(campaigns);
        }

        [HttpGet("details/{campaignId}")]
        public async Task<IActionResult> GetCampaign(Guid campaignId)
        {
            var campaign = await _campaignService.GetCampaignByIdAsync(campaignId);
            if (campaign == null) return NotFound();
            return Ok(campaign);
        }

        [HttpDelete("{campaignId}")]
        [Authorize]
        public async Task<IActionResult> DeleteCampaign(Guid campaignId)
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var email = User.FindFirst(ClaimTypes.Email)?.Value;
            var currentUser = email ?? userId;

            var campaign = await _campaignService.GetCampaignByIdAsync(campaignId);
            if (campaign == null) return NotFound();

            if (campaign.GameMasterId != currentUser && campaign.GameMasterId != "unknown" && !string.IsNullOrEmpty(campaign.GameMasterId))
            {
                return Forbid();
            }

            await _campaignService.DeleteCampaignAsync(campaignId);
            return Ok();
        }

        [HttpPost("{campaignId}/image")]
        [Authorize]
        [RequestSizeLimit(5 * 1024 * 1024)]
        public async Task<IActionResult> UploadCampaignImage(Guid campaignId, IFormFile image)
        {
            if (image == null || image.Length == 0)
            {
                return BadRequest(new { Error = "An image file is required." });
            }

            var campaign = await _campaignService.GetCampaignByIdAsync(campaignId);
            if (campaign == null) return NotFound();
            if (!CanManageCampaign(campaign)) return Forbid();

            var allowedTypes = new[] { "image/jpeg", "image/png", "image/webp" };
            if (!allowedTypes.Contains(image.ContentType, StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest(new { Error = "Only JPEG, PNG, and WebP images are supported." });
            }

            var extension = image.ContentType switch
            {
                "image/png" => ".png",
                "image/webp" => ".webp",
                _ => ".jpg"
            };
            var directory = Path.Combine(_environment.ContentRootPath, "campaign-images");
            Directory.CreateDirectory(directory);
            var filePath = Path.Combine(directory, $"{campaignId}{extension}");

            foreach (var existingExtension in new[] { ".jpg", ".png", ".webp" })
            {
                var existingPath = Path.Combine(directory, $"{campaignId}{existingExtension}");
                if (!string.Equals(existingPath, filePath, StringComparison.OrdinalIgnoreCase) && System.IO.File.Exists(existingPath))
                {
                    System.IO.File.Delete(existingPath);
                }
            }

            await using (var stream = System.IO.File.Create(filePath))
            {
                await image.CopyToAsync(stream);
            }

            campaign.ImageUrl = $"/api/Campaign/{campaignId}/image";
            await _campaignService.UpdateCampaignAsync(campaign);
            return Ok(new { ImageUrl = campaign.ImageUrl });
        }

        [HttpGet("{campaignId}/image")]
        public async Task<IActionResult> GetCampaignImage(Guid campaignId)
        {
            var campaign = await _campaignService.GetCampaignByIdAsync(campaignId);
            if (campaign?.ImageUrl == null) return NotFound();

            var directory = Path.Combine(_environment.ContentRootPath, "campaign-images");
            foreach (var extension in new[] { ".jpg", ".png", ".webp" })
            {
                var filePath = Path.Combine(directory, $"{campaignId}{extension}");
                if (System.IO.File.Exists(filePath))
                {
                    return PhysicalFile(filePath, GetContentType(extension), enableRangeProcessing: true);
                }
            }

            return NotFound();
        }

        private bool CanManageCampaign(Campaign campaign)
        {
            var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var email = User.FindFirst(ClaimTypes.Email)?.Value;
            var currentUser = email ?? userId;
            return campaign.GameMasterId == currentUser ||
                   campaign.GameMasterId == "unknown" ||
                   string.IsNullOrEmpty(campaign.GameMasterId);
        }

        private static string GetContentType(string extension) => extension switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "image/jpeg"
        };

        [HttpPost("active")]
        public async Task<IActionResult> SetActiveCampaign([FromBody] SetActiveCampaignRequest request)
        {
            await _campaignService.SetActiveCampaignAsync(request.GuildId, request.CampaignId);
            return Ok();
        }

        [HttpGet("{guildId}/active")]
        public async Task<IActionResult> GetActiveCampaign(string guildId)
        {
            var campaign = await _campaignService.GetActiveCampaignAsync(guildId);
            if (campaign == null) return NotFound();
            return Ok(campaign);
        }

        [HttpPost("players")]
        public async Task<IActionResult> AddPlayer([FromBody] AddPlayerRequest request)
        {
            await _campaignService.AddPlayerAsync(request.CampaignId, request.CharacterName);
            return Ok();
        }

        [HttpDelete("players/{campaignId}/{characterName}")]
        public async Task<IActionResult> RemovePlayer(Guid campaignId, string characterName)
        {
            await _campaignService.RemovePlayerAsync(campaignId, characterName);
            return Ok();
        }

        [HttpGet("players/{campaignId}")]
        public async Task<IActionResult> GetPlayers(Guid campaignId)
        {
            var players = await _campaignService.GetPlayersAsync(campaignId);
            return Ok(players);
        }
    }
}
